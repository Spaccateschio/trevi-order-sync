import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Camera, Images, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { SharedImageGallery } from "@/components/images/shared-image-gallery";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { saveProductImage } from "@/lib/product-images.functions";
import { refreshProductImageQueries } from "@/lib/product-image-cache";
import { needsPhotoReplacementConfirmation, PRODUCT_PHOTO_CHOICES } from "@/lib/product-image-picker";
import { useProductLibraryImageSelection } from "./product-image-gallery-dialog";
const ACCEPTED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_SOURCE_BYTES = 12 * 1024 * 1024;
const MAX_SOURCE_DIMENSION = 8000;


async function canvasBlob(bitmap: ImageBitmap, maxDimension: number, quality: number) {
  const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Impossibile elaborare l’immagine");
  context.drawImage(bitmap, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));
  if (!blob || blob.type !== "image/webp") throw new Error("Il browser non riesce a creare un’immagine WEBP");
  return blob;
}

async function blobToBase64(blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  const chunk = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunk) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunk));
  }
  return btoa(binary);
}

async function optimize(file: File) {
  if (!ACCEPTED_TYPES.has(file.type)) throw new Error("Formato non valido. Usa JPG, PNG o WEBP");
  if (!file.size || file.size > MAX_SOURCE_BYTES) throw new Error("Il file deve essere inferiore a 12 MB");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("Il file non è un’immagine valida o è danneggiato");
  }
  try {
    if (!bitmap.width || !bitmap.height || bitmap.width > MAX_SOURCE_DIMENSION || bitmap.height > MAX_SOURCE_DIMENSION) {
      throw new Error("L’immagine non può superare 8.000 × 8.000 pixel");
    }
    const image = await canvasBlob(bitmap, 1600, 0.82);
    const thumbnail = await canvasBlob(bitmap, 160, 0.75);
    if (image.size > 2 * 1024 * 1024 || thumbnail.size > 150 * 1024) {
      throw new Error("L’immagine resta troppo pesante dopo l’ottimizzazione");
    }
    return { imageBase64: await blobToBase64(image), thumbnailBase64: await blobToBase64(thumbnail) };
  } finally {
    bitmap.close();
  }
}

function isCoarsePointer() {
  return typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches === true;
}

function WebcamCapture({ onCapture, onClose }: { onCapture: (file: File) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Fotocamera non disponibile. Usa «Carica immagine».");
      return;
    }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false })
      .then((stream) => {
        if (cancelled) { stream.getTracks().forEach((track) => track.stop()); return; }
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
      })
      .catch(() => { if (!cancelled) setError("Fotocamera non disponibile o permesso negato. Usa «Carica immagine»."); });
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, []);

  const shoot = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.drawImage(video, 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) return;
      onCapture(new File([blob], "foto.jpg", { type: "image/jpeg" }));
    }, "image/jpeg", 0.92);
  };

  return <div className="mt-2 border border-border bg-muted/30 p-2">
    {error ? <p className="text-sm text-destructive">{error}</p> : <>
      <video ref={videoRef} autoPlay playsInline muted className="max-h-64 w-full object-contain" />
      <div className="mt-2 flex gap-2">
        <Button type="button" size="sm" onClick={shoot}><Camera />Scatta</Button>
        <Button type="button" variant="outline" size="sm" onClick={onClose}>Annulla</Button>
      </div>
    </>}
    {error ? <div className="mt-2"><Button type="button" variant="outline" size="sm" onClick={onClose}>Chiudi</Button></div> : null}
  </div>;
}


/** One editor shared by every product-photo entry point; opening never writes. */
export function ProductImagePicker({ productId, productName, open, onOpenChange }: {
  productId: string; productName: string; open: boolean; onOpenChange: (open: boolean) => void;
}) {
  // Mount only while open, so each opening reads a fresh own-photo ID and resets camera/files.
  return open ? <ProductImagePickerContent key={productId} productId={productId} productName={productName} onOpenChange={onOpenChange} /> : null;
}
function ProductImagePickerContent({ productId, productName, onOpenChange }: {
  productId: string; productName: string; onOpenChange: (open: boolean) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const [webcamOpen, setWebcamOpen] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const client = useQueryClient();
  const save = useServerFn(saveProductImage);
  const own = useQuery({
    queryKey: ["product-image-own-meta", productId], staleTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase.from("product_images").select("id").eq("product_id", productId).maybeSingle();
      if (error) throw new Error("Impossibile leggere la foto attuale. Riprova.");
      return data?.id ?? null;
    },
  });
  const upload = useMutation({
    mutationFn: async (file: File) => {
      if (!own.isSuccess) throw new Error("Attendi la lettura della foto attuale");
      const optimized = await optimize(file);
      return save({ data: { productId, expectedImageId: own.data, ...optimized } });
    },
    onSuccess: async () => {
      await refreshProductImageQueries(client, productId);
      toast.success("Immagine prodotto aggiornata");
      onOpenChange(false);
    },
    onError: (error: Error) => toast.error(error.message),
  });
  const select = useProductLibraryImageSelection(productId, () => onOpenChange(false));
  const busy = upload.isPending || select.isPending;
  const accept = (file: File) => {
    if (!own.isSuccess) return;
    if (needsPhotoReplacementConfirmation(own.data)) setPendingFile(file);
    else upload.mutate(file);
  };
  return <>
    <Dialog open onOpenChange={next => { if (!busy && !pendingFile) onOpenChange(next); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader><DialogTitle>Foto di {productName}</DialogTitle><DialogDescription>La stessa foto in tutte le pagine del prodotto.</DialogDescription></DialogHeader>
        <Tabs defaultValue={PRODUCT_PHOTO_CHOICES[0]}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="galleria" disabled={busy}><Images className="size-4" />Galleria</TabsTrigger>
            <TabsTrigger value="carica" disabled={busy}><Upload className="size-4" />Carica</TabsTrigger>
            <TabsTrigger value="scatta" disabled={busy}><Camera className="size-4" />Scatta</TabsTrigger>
          </TabsList>
          <TabsContent value="galleria"><SharedImageGallery productName={productName} disabled={busy} onChoose={image => select.mutate(image.id)} /></TabsContent>
          <TabsContent value="carica" className="space-y-3 py-4">
            <p className="text-sm text-muted-foreground">Dal computer o dal telefono. JPG, PNG o WebP fino a 12 MB.</p>
            <Button disabled={busy || !own.isSuccess} onClick={() => fileInput.current?.click()}><Upload />Carica immagine</Button>
          </TabsContent>
          <TabsContent value="scatta" className="space-y-3 py-4">
            <p className="text-sm text-muted-foreground">Usa la fotocamera del telefono o la webcam del computer.</p>
            {webcamOpen ? <WebcamCapture onCapture={file => { setWebcamOpen(false); accept(file); }} onClose={() => setWebcamOpen(false)} /> :
              <Button disabled={busy || !own.isSuccess} onClick={() => { if (isCoarsePointer()) cameraInput.current?.click(); else setWebcamOpen(true); }}><Camera />Scatta foto</Button>}
          </TabsContent>
        </Tabs>
        {own.isError ? <div role="alert"><p>{own.error.message}</p><Button variant="outline" onClick={() => void own.refetch()}>Riprova</Button></div> : null}
        {busy ? <p role="status" className="text-sm text-muted-foreground">Elaborazione…</p> : null}
        <input ref={fileInput} aria-label="File immagine prodotto" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={e => { const file = e.target.files?.[0]; e.currentTarget.value = ""; if (file) accept(file); }} />
        <input ref={cameraInput} aria-label="Foto dalla fotocamera" type="file" accept="image/*" capture="environment" className="sr-only" onChange={e => { const file = e.target.files?.[0]; e.currentTarget.value = ""; if (file) accept(file); }} />
      </DialogContent>
    </Dialog>
    <AlertDialog open={Boolean(pendingFile)} onOpenChange={next => { if (!next) setPendingFile(null); }}>
      <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Sostituire la foto attuale?</AlertDialogTitle><AlertDialogDescription>La nuova foto sostituirà quella propria del prodotto in tutte le pagine. La galleria resta invariata.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Annulla</AlertDialogCancel><AlertDialogAction onClick={() => { const file = pendingFile; setPendingFile(null); if (file) upload.mutate(file); }}>Sostituisci foto</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
    </AlertDialog>
  </>;
}
