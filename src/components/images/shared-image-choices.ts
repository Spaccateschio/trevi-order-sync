import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listSharedImages } from "@/lib/shared-images.functions";

/** Read only: share the paginated library between product previews and the picker. */
export function useSharedImageChoices(enabled = true) {
  const read = useServerFn(listSharedImages);
  return useQuery({
    queryKey: ["shared-image-choices"],
    enabled,
    staleTime: 8 * 60 * 1000,
    queryFn: async () => {
      const first = await read({ data: { search: "", category: "", page: 0 } });
      const items = [...first.items];
      for (let page = 1; page < Math.ceil(first.total / 24); page++) {
        const next = await read({ data: { search: "", category: "", page } });
        items.push(...next.items);
      }
      return items;
    },
  });
}