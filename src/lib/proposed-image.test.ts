import { describe, expect, it } from "vitest";

import { proposedLibraryImageId } from "./proposed-image";

describe("foto proposta sulla card", () => {
  it("si può salvare con un tocco solo quando è una proposta della galleria", () => {
    expect(proposedLibraryImageId({ id: "img-1:proposta:prod-9", source: "proposta" })).toBe("img-1");
    expect(proposedLibraryImageId({ id: "img-1", source: "libreria" })).toBeNull();
    expect(proposedLibraryImageId({ id: "foto-propria", source: "propria" })).toBeNull();
  });
});
