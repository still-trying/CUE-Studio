import { describe, expect, it } from "vitest";
import { viewSaved } from "@/lib/saved-view";

describe("viewSaved", () => {
  it("reads a title and a description", () => {
    expect(viewSaved({ type: "title", content: { text: "Hello" } })).toMatchObject({ label: "Title", copy: "Hello" });
    expect(viewSaved({ type: "description", content: { text: "Body" } })).toMatchObject({ label: "Description", body: "Body" });
  });

  it("copies a hashtag set as one line", () => {
    const v = viewSaved({ type: "hashtags", content: { tags: ["#a", "#b"] } });
    expect(v).toMatchObject({ hashtags: ["#a", "#b"], copy: "#a #b" });
  });

  it("copies a direction as title, description, hashtags", () => {
    const v = viewSaved({
      type: "direction",
      content: { kind: "cinematic", title: "T", description: "D", hashtags: ["#x"] },
    });
    expect(v?.label).toBe("Direction · Cinematic");
    expect(v?.copy).toBe("T\n\nD\n\n#x");
  });

  it.each([null, "str", 5, {}, { text: 1 }])("returns null instead of throwing for bad content %j", (content) => {
    expect(viewSaved({ type: "title", content })).toBeNull();
    expect(viewSaved({ type: "direction", content })).toBeNull();
    expect(viewSaved({ type: "hashtags", content })).toBeNull();
  });
});
