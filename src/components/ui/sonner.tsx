import { Toaster as Sonner, toast } from "sonner";

// Gli errori restano più a lungo degli esiti riusciti e si chiudono con un tocco: un errore non deve sfuggire.
const patched = toast as typeof toast & { __longErrors?: boolean };
if (!patched.__longErrors) {
  const showError = toast.error;
  toast.error = ((message, data) => showError(message, { duration: 7000, closeButton: true, ...data })) as typeof toast.error;
  patched.__longErrors = true;
}

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group"
      position="top-center"
      duration={2000}
      visibleToasts={2}
      offset="calc(env(safe-area-inset-top) + 0.5rem)"
      mobileOffset="calc(env(safe-area-inset-top) + 0.5rem)"
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg",
          description: "group-[.toast]:text-muted-foreground",
          actionButton: "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton: "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
