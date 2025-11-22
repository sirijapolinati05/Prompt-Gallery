import { useState, useEffect, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { createPortal } from "react-dom";

interface Prompt {
  id?: string;
  image_url: string | null;
  prompt_text: string;
  ai_tool: string;
  category: string;
  created_at?: string;
}

interface PromptFormProps {
  onClose: () => void;
  onSubmit: (data: {
    image_url: string | null;
    prompt_text: string;
    ai_tool: string;
    category: string;
  }) => void;
  initialPrompt?: Prompt | null;
  triggerElement?: HTMLElement | null;
}

const CATEGORIES = ["Couple", "Kids", "Men", "Women"];

const PromptForm = ({ onClose, onSubmit, initialPrompt, triggerElement }: PromptFormProps) => {
  const [availableImages, setAvailableImages] = useState<Record<string, string[]>>({});
  const [selectedCategory, setSelectedCategory] = useState<string>(CATEGORIES[0]);
  const [imagePreview, setImagePreview] = useState<string>("");
  const [promptText, setPromptText] = useState("");
  const [aiTool, setAiTool] = useState("");
  const [category, setCategory] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialPrompt) {
      setPromptText(initialPrompt.prompt_text || "");
      setAiTool(initialPrompt.ai_tool || "");
      setCategory(initialPrompt.category || "");
      setImagePreview(initialPrompt.image_url || "");
    }
  }, [initialPrompt]);

  useEffect(() => {
    if (triggerElement && dialogRef.current) {
      const rect = triggerElement.getBoundingClientRect();
      const dialog = dialogRef.current;
      dialog.style.position = "absolute";
      dialog.style.top = `${rect.bottom + window.scrollY}px`;
      dialog.style.left = `${rect.left + window.scrollX}px`;
      dialog.style.maxWidth = "28rem";
      dialog.style.zIndex = "50";
    }
  }, [triggerElement]);

  useEffect(() => {
    // assets discovery (same as before)
    try {
      // @ts-ignore
      const modules = (import.meta as any).glob("../Prompt-Images/*/*.{png,jpg,jpeg,webp,svg}", {
        eager: true,
        as: "url",
      });

      if (modules && typeof modules === "object") {
        type Entry = { folder: string; filename: string; url: string };
        const entries: Entry[] = Object.keys(modules).map((path) => {
          const parts = path.split("/");
          const folder = parts[2] || "Uncategorized";
          const filename = parts[3] || parts[parts.length - 1] || path;
          const url = (modules as Record<string, string>)[path];
          return { folder, filename, url };
        });

        const map: Record<string, string[]> = {};
        entries.forEach((e) => {
          if (!map[e.folder]) map[e.folder] = [];
          map[e.folder].push(e.filename + "||" + e.url);
        });

        Object.keys(map).forEach((folder) => {
          map[folder].sort((a, b) => {
            const fa = a.split("||")[0];
            const fb = b.split("||")[0];
            return fa.localeCompare(fb, undefined, { numeric: true, sensitivity: "base" });
          });
          map[folder] = map[folder].map((comp) => comp.split("||")[1]);
        });

        CATEGORIES.forEach((c) => {
          if (!map[c]) map[c] = [];
        });

        setAvailableImages(map);
        return;
      }
    } catch (e) {
      // not Vite or glob not available — continue to fallback
    }

    try {
      // @ts-ignore
      const req = (require as any).context("../Prompt-Images", true, /\.(png|jpe?g|svg|webp)$/);
      const keys = req.keys();
      type Entry2 = { folder: string; filename: string; url: string };
      const entries: Entry2[] = keys.map((key: string) => {
        const clean = key.replace(/^\.\//, "");
        const parts = clean.split("/");
        const folder = parts[0] || "Uncategorized";
        const filename = parts.slice(1).join("/") || clean;
        const moduleResult = req(key);
        const url = moduleResult.default || moduleResult;
        return { folder, filename, url };
      });

      const map: Record<string, string[]> = {};
      entries.forEach((e) => {
        if (!map[e.folder]) map[e.folder] = [];
        map[e.folder].push(e.filename + "||" + e.url);
      });

      Object.keys(map).forEach((folder) => {
        map[folder].sort((a, b) => {
          const fa = a.split("||")[0];
          const fb = b.split("||")[0];
          return fa.localeCompare(fb, undefined, { numeric: true, sensitivity: "base" });
        });
        map[folder] = map[folder].map((comp) => comp.split("||")[1]);
      });

      CATEGORIES.forEach((c) => {
        if (!map[c]) map[c] = [];
      });

      setAvailableImages(map);
      return;
    } catch (e) {
      // no fallback available
    }

    const empty: Record<string, string[]> = {};
    CATEGORIES.forEach((c) => (empty[c] = []));
    setAvailableImages(empty);
  }, []);

  const handleImageSelect = (url: string) => {
    setImagePreview(url);
    if (!category) setCategory(selectedCategory);
  };
  const removeImage = () => setImagePreview("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalCategory = category || selectedCategory || "";
    if (!promptText || !aiTool || !finalCategory) {
      toast.error("Please fill in all required fields");
      return;
    }
    setIsSubmitting(true);
    try {
      if (typeof onSubmit !== "function") {
        throw new Error("onSubmit handler not provided");
      }
      await Promise.resolve(
        onSubmit({
          image_url: imagePreview || null,
          prompt_text: promptText,
          ai_tool: aiTool,
          category: finalCategory,
        })
      );
      setImagePreview("");
      setPromptText("");
      setAiTool("");
      setCategory("");
      toast.success("Prompt added");
      onClose();
    } catch (err: any) {
      console.error("Error saving prompt:", err);
      const msg = err?.message || "Failed to submit. Try again.";
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  /*
    Styling approach:
    - `.floating-box` creates the inserted/pulled-out 3D look.
    - Inputs are visually moved outside the card using negative margins and higher z-index.
    - Shadows and inset shadows provide depth so each box looks like it's attached to the card surface.
    - Added scrollbar hide rules so the form and inner lists don't show visible scrollbars.
  */
  const formContent = (
    <Card
      className="three-d-card max-w-lg w-full sm:w-[28rem] bg-muted"
      style={{ maxHeight: "80vh", overflowY: "auto" } as React.CSSProperties}
    >
      <style>
        {`
          /* base card that looks like a thick button */
          .three-d-card {
            border-radius: 1rem;
            overflow: visible;
            background: linear-gradient(180deg, #ffffff, #f7f7f9);
            box-shadow:
              0 18px 0 rgba(0,0,0,0.06),
              0 28px 40px rgba(0,0,0,0.18),
              inset 0 -4px 0 rgba(0,0,0,0.03);
            transform: perspective(900px) translateZ(0) rotateX(1deg);
            border: 1px solid rgba(0,0,0,0.06);
            /* hide scrollbars on the card itself */
            -ms-overflow-style: none; /* IE 10+ */
            scrollbar-width: none; /* Firefox */
          }

          /* hide webkit scrollbars */
          .three-d-card::-webkit-scrollbar { display: none; }

          .sticky-header {
            position: sticky;
            top: 0;
            z-index: 10;
            backdrop-filter: blur(2px);
            background: linear-gradient(180deg, rgba(255,255,255,0.98), rgba(250,250,250,0.98));
            border-bottom: 1px solid rgba(0,0,0,0.04);
            padding: 0.75rem 1rem;
            border-top-left-radius: 1rem;
            border-top-right-radius: 1rem;
          }

          /* Floating / inserted boxes */
          .floating-box {
            position: relative;
            background: #fff;
            border-radius: 12px;
            padding: 0.5rem;
            margin-top: -18px; /* lift out of card visually */
            margin-bottom: 12px;
            z-index: 20;
            box-shadow: 0 10px 18px rgba(16,24,40,0.06), 0 2px 4px rgba(16,24,40,0.04);
            border: 1px solid rgba(16,24,40,0.06);
            transform: translateZ(0);
            transition: transform 150ms ease, box-shadow 150ms ease;
            /* main trick: make it look pushed into the card by moving it slightly down and using inset shadow */
            transform: translateY(4px);
            box-shadow: inset 0 6px 12px rgba(2,6,23,0.03), 0 10px 18px rgba(16,24,40,0.06);
          }

          /* Inner bevel to accentuate inserted look */
          .floating-box::before {
            content: '';
            position: absolute;
            inset: 0;
            border-radius: 12px;
            pointer-events: none;
            box-shadow: inset 0 2px 0 rgba(255,255,255,0.6), inset 0 -6px 14px rgba(2,6,23,0.03);
          }

          /* Slight variation for the big image box to make it feel more button-like but still inset */
          .floating-box--image {
            padding: 0.25rem;
            display: block;
            transform: translateY(2px);
          }

          /* Make inputs look inset on their own surface */
          .floating-box .input, .floating-box textarea {
            width: 100%;
            border-radius: 10px;
            border: 1px solid rgba(15,23,42,0.06);
            padding: 0.6rem 0.75rem;
            box-shadow: inset 0 2px 6px rgba(2,6,23,0.04);
            background: linear-gradient(180deg, #f8f9fb, #ffffff);
            outline: none;
          }

          .floating-box .input:focus, .floating-box textarea:focus {
            box-shadow: 0 6px 18px rgba(14,165,233,0.06), inset 0 2px 6px rgba(2,6,23,0.04);
            border-color: rgba(14,165,233,0.35);
          }

          /* small label spacing to visually attach labels to floating box */
          .floating-box-label {
            font-size: 0.75rem;
            color: #374151;
            margin-bottom: 6px;
            display: block;
          }

          /* gallery stays inside card but slightly recessed */
          .gallery-wrap {
            border-radius: 8px;
            padding: 0.5rem;
            background: linear-gradient(180deg, rgba(0,0,0,0.01), rgba(0,0,0,0.00));
            box-shadow: inset 0 2px 6px rgba(2,6,23,0.02);
          }

          /* image thumbnails */
          .thumb-btn { transition: transform 120ms ease, box-shadow 120ms ease; }
          .thumb-btn:hover { transform: translateY(-4px); box-shadow: 0 10px 20px rgba(2,6,23,0.06); }

          /* hide native scrollbars while allowing scroll for inner sections */
          .no-visible-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
          .no-visible-scrollbar::-webkit-scrollbar { display: none; }
          .no-visible-scrollbar-inner { -ms-overflow-style: none; scrollbar-width: none; }
          .no-visible-scrollbar-inner::-webkit-scrollbar { display: none; }

          /* Also ensure the scrollable gallery doesn't show a scrollbar on WebKit */
          .gallery-wrap { overflow: hidden; }
          .gallery-wrap > div { overflow-y: auto; -ms-overflow-style: none; scrollbar-width: none; }
          .gallery-wrap > div::-webkit-scrollbar { display: none; }
        `}
      </style>

      <CardHeader className="flex flex-row items-center justify-between p-4 sticky-header">
        <CardTitle className="text-lg">{initialPrompt ? "Edit Prompt" : "Add New Prompt"}</CardTitle>
        <Button variant="ghost" size="icon" onClick={onClose}>
          <X className="w-4 h-4" />
        </Button>
      </CardHeader>

      <CardContent className="p-4 space-y-6 no-visible-scrollbar" style={{ maxHeight: "80vh", overflowY: "auto" }}>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Pick Image Category - rendered as floating box */}
          <div className="floating-box">
            <label className="floating-box-label">Pick Image Category</label>
            <Select value={selectedCategory} onValueChange={setSelectedCategory}>
              <SelectTrigger className="text-sm input">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Selected Image - bigger floating visual */}
          <div className="floating-box floating-box--image">
            <label className="floating-box-label">Selected Image</label>
            {imagePreview ? (
              <div className="relative">
                <img src={imagePreview} className="w-full h-40 object-cover rounded-lg" alt="selected" />
                <Button
                  type="button"
                  variant="destructive"
                  size="icon"
                  className="absolute top-2 right-2"
                  onClick={removeImage}
                >
                  <X className="w-3 h-3" />
                </Button>
              </div>
            ) : (
              <div className="w-full h-40 border-2 border-dashed rounded-lg flex items-center justify-center">
                <span className="text-xs">Select from gallery below</span>
              </div>
            )}
          </div>

          {/* Gallery (recessed inside card) */}
          <div>
            <label className="text-sm">Gallery — {selectedCategory}</label>
            <div className="gallery-wrap mt-2 grid grid-cols-3 gap-2 p-1 border rounded-md no-visible-scrollbar-inner" style={{ maxHeight: "200px", overflowY: "auto" }}>
              {(availableImages[selectedCategory] || []).length === 0 ? (
                <div className="col-span-3 text-xs text-muted-foreground">
                  No images found in <code>src/Prompt-Images/{selectedCategory}</code>. Add images and rebuild / restart dev server.
                </div>
              ) : (
                (availableImages[selectedCategory] || []).map((url, idx) => {
                  const isSelected = url === imagePreview;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleImageSelect(url)}
                      className={`thumb-btn relative rounded overflow-hidden border ${isSelected ? "ring-2 ring-blue-300 border-blue-500" : "border-transparent"}`}
                      aria-pressed={isSelected}
                    >
                      <img src={url} alt={`${selectedCategory}-${idx}`} className="w-full h-20 object-cover rounded" />
                      {isSelected && <span className="absolute top-0 left-0 bg-blue-500 text-white text-[10px] px-1">Selected</span>}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Prompt Text - floating description box */}
          <div className="floating-box">
            <label htmlFor="promptText" className="floating-box-label">
              Prompt Text <span className="text-destructive">*</span>
            </label>
            <Textarea id="promptText" placeholder="Enter AI prompt..." value={promptText} onChange={(e) => setPromptText(e.target.value)} rows={3} required className="input" />
          </div>

          {/* AI Tool - floating small box */}
          <div className="floating-box">
            <label htmlFor="aiTool" className="floating-box-label">
              AI Tool <span className="text-destructive">*</span>
            </label>
            <input id="aiTool" className="input" placeholder="e.g., Midjourney, DALL-E" value={aiTool} onChange={(e) => setAiTool(e.target.value)} required />
          </div>

          {/* Prompt Category - floating select */}
          <div className="floating-box">
            <label className="floating-box-label">Prompt Category <span className="text-destructive">*</span></label>
            <Select value={category} onValueChange={setCategory} required>
              <SelectTrigger className="text-sm input">
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Men">Men</SelectItem>
                <SelectItem value="Women">Women</SelectItem>
                <SelectItem value="Couple">Couple</SelectItem>
                <SelectItem value="Kids">Kids</SelectItem>
                <SelectItem value="All Prompts">All Prompts</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? "Loading..." : initialPrompt ? "Update Prompt" : "Add Prompt"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );

  return createPortal(
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent
        ref={dialogRef}
        className="p-0 border-none bg-transparent shadow-none"
        style={{
          maxHeight: "90vh",
        }}
      >
        {formContent}
      </DialogContent>
    </Dialog>,
    document.body
  );
};

export default PromptForm;
