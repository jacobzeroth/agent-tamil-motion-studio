import React, { useEffect, useMemo, useState } from "react";
import {
  Braces,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Lock,
  LockOpen,
  Plus,
  Save,
  Trash2,
  Undo2,
} from "lucide-react";
import type { SceneContent, SceneRecord, SceneType, SubtitleCue } from "../../shared/types";
import { SCENE_TYPES } from "../../shared/types";
import { formatTimecode } from "../lib/format";
import {
  Button,
  Field,
  IconButton,
  Input,
  Panel,
  SectionLabel,
  Select,
  Textarea,
  cx,
} from "./ui";

const TYPE_LABELS: Record<SceneType, string> = {
  title: "Title / hook",
  definition: "Definition",
  loop: "Observe–think–act loop",
  compare: "Compare",
  workflow: "Workflow",
  demo: "Demo / practice",
  tools: "Tools",
  mechanics: "Mechanics / guardrails",
  summary: "Summary",
  outro: "Outro",
  concept: "Concept (generic)",
  keyword: "Keyword spotlight",
  stat: "Big number",
  steps: "Steps / process",
};

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function wrapCue(text: string, maxChars = 42): string[] {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return [""];
  if (cleaned.length <= maxChars) return [cleaned];
  const words = cleaned.split(" ");
  if (words.length < 2) return [cleaned];
  let best = [cleaned];
  let bestScore = Number.POSITIVE_INFINITY;
  for (let index = 1; index < words.length; index += 1) {
    const first = words.slice(0, index).join(" ");
    const second = words.slice(index).join(" ");
    const score =
      Math.abs(first.length - second.length) +
      Math.max(0, first.length - maxChars) * 5 +
      Math.max(0, second.length - maxChars) * 5;
    if (score < bestScore) {
      bestScore = score;
      best = [first, second];
    }
  }
  return best;
}

interface Draft {
  type: SceneType;
  section: string;
  narration: string;
  content: SceneContent;
  cues: SubtitleCue[];
}

function draftFromScene(scene: SceneRecord): Draft {
  return {
    type: scene.type,
    section: scene.section,
    narration: scene.narration,
    content: clone(scene.content),
    cues: clone(scene.cues),
  };
}

function snap(draft: Draft): string {
  return JSON.stringify(draft);
}

export function SceneInspector({
  scene,
  totalScenes,
  saving,
  onSave,
  onLock,
}: {
  scene: SceneRecord;
  totalScenes: number;
  saving: boolean;
  onSave: (patch: Record<string, unknown>) => Promise<void>;
  onLock: (locked: boolean) => Promise<void>;
}) {
  const [draft, setDraft] = useState<Draft>(() => draftFromScene(scene));
  const [baseline, setBaseline] = useState(() => snap(draftFromScene(scene)));
  const [jsonOpen, setJsonOpen] = useState(false);
  const [jsonText, setJsonText] = useState("");
  const [jsonDirty, setJsonDirty] = useState(false);
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [lockBusy, setLockBusy] = useState(false);

  useEffect(() => {
    const next = draftFromScene(scene);
    setDraft(next);
    setBaseline(snap(next));
    setJsonOpen(false);
    setJsonDirty(false);
    setJsonError(null);
  }, [scene.id]);

  const dirty = snap(draft) !== baseline;
  const points = useMemo(
    () => (Array.isArray(draft.content.points) ? draft.content.points : []),
    [draft.content.points],
  );

  const setContent = (key: string, value: unknown) => {
    setDraft((current) => ({
      ...current,
      content: { ...current.content, [key]: value },
    }));
  };

  const setPoints = (next: { label: string; tamil?: string; detail?: string }[]) => {
    setContent("points", next);
  };

  const updateCue = (index: number, patch: Partial<SubtitleCue>) => {
    setDraft((current) => ({
      ...current,
      cues: current.cues.map((cue, cueIndex) =>
        cueIndex === index ? { ...cue, ...patch } : cue,
      ),
    }));
  };

  const addCue = () => {
    const last = draft.cues[draft.cues.length - 1];
    const start = last ? Math.min(scene.audioDurationMs / 1000, last.end + 0.2) : 0;
    setDraft((current) => ({
      ...current,
      cues: [
        ...current.cues,
        {
          text: "",
          start: Number(start.toFixed(2)),
          end: Number((start + 1.8).toFixed(2)),
          lines: [""],
          words: [],
        },
      ],
    }));
  };

  const removeCue = (index: number) => {
    setDraft((current) => ({
      ...current,
      cues: current.cues.filter((_, cueIndex) => cueIndex !== index),
    }));
  };

  const save = async () => {
    let content = draft.content;
    if (jsonOpen && jsonDirty) {
      try {
        const parsed = JSON.parse(jsonText) as SceneContent;
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          throw new Error("Scene content must be a JSON object.");
        }
        content = parsed;
      } catch (error) {
        setJsonError(error instanceof Error ? error.message : String(error));
        return;
      }
    }
    setJsonError(null);
    const cues = draft.cues
      .map((cue) => ({
        text: cue.text.trim(),
        start: Math.max(0, Number(cue.start) || 0),
        end: Math.max(0, Number(cue.end) || 0),
        lines: wrapCue(cue.text),
        words: cue.words ?? [],
      }))
      .filter((cue) => cue.text.length > 0)
      .map((cue) => ({
        ...cue,
        end: Math.max(cue.start + 0.2, cue.end),
        lines: cue.lines.filter(Boolean),
      }));
    const snapshot: Draft = { ...draft, content, cues };
    await onSave({
      type: draft.type,
      section: draft.section,
      narration: draft.narration,
      content,
      cues,
    });
    setDraft(snapshot);
    setBaseline(snap(snapshot));
    setJsonDirty(false);
  };

  const reset = () => {
    const next = draftFromScene(scene);
    setDraft(next);
    setBaseline(snap(next));
    setJsonDirty(false);
    setJsonError(null);
  };

  const toggleLock = async () => {
    setLockBusy(true);
    try {
      await onLock(!scene.locked);
    } finally {
      setLockBusy(false);
    }
  };

  return (
    <Panel className="flex max-h-[calc(100vh-2rem)] flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-line/60 px-3.5 py-3">
        <div className="min-w-0">
          <SectionLabel>Scene inspector</SectionLabel>
          <div className="mt-1 flex items-center gap-2">
            <span className="font-mono text-[10px] text-accent">
              {String(scene.index + 1).padStart(2, "0")}
            </span>
            <span className="truncate text-[12px] font-medium text-ink">{scene.slug}</span>
            <span className="text-[10px] text-faint">/ {totalScenes}</span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <IconButton
            label={scene.locked ? "Unlock scene (allow re-plan)" : "Lock scene (preserve across re-plan)"}
            onClick={() => void toggleLock()}
            disabled={lockBusy}
            className={scene.locked ? "border-accent/35 bg-accent/10 text-accent" : ""}
          >
            {scene.locked ? <Lock size={14} /> : <LockOpen size={14} />}
          </IconButton>
          <IconButton label="Discard changes" onClick={reset} disabled={!dirty || saving}>
            <Undo2 size={14} />
          </IconButton>
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-3.5 py-4">
        <div className="flex items-center justify-between gap-3 rounded-lg border border-line/70 bg-[#111614] px-3 py-2">
          <div>
            <div className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">Window</div>
            <div className="mt-0.5 font-mono text-[10px] text-muted">
              {formatTimecode((scene.startMs ?? 0) / 1000)} — {formatTimecode((scene.endMs ?? 0) / 1000)}
            </div>
          </div>
          <div className="text-right">
            <div className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">Duration</div>
            <div className="mt-0.5 font-mono text-[10px] text-muted">
              {((scene.audioDurationMs || (scene.endMs ?? 0) - (scene.startMs ?? 0)) / 1000).toFixed(2)}s
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Template">
            <Select
              value={draft.type}
              onChange={(event) =>
                setDraft((current) => ({ ...current, type: event.target.value as SceneType }))
              }
            >
              {SCENE_TYPES.map((type) => (
                <option key={type} value={type}>
                  {TYPE_LABELS[type]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Section">
            <Input
              value={draft.section}
              onChange={(event) =>
                setDraft((current) => ({ ...current, section: event.target.value }))
              }
              placeholder="PART 02"
            />
          </Field>
        </div>

        <Field
          label="Narration"
          hint="The spoken sentence for this window. Re-plan uses narration; rendering does not speak it."
        >
          <Textarea
            value={draft.narration}
            onChange={(event) =>
              setDraft((current) => ({ ...current, narration: event.target.value }))
            }
            rows={3}
            className="font-tamil text-[12px]"
          />
        </Field>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <SectionLabel>On-screen copy</SectionLabel>
            <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
              Tamil + English
            </span>
          </div>
          <Field label="Headline">
            <Textarea
              value={typeof draft.content.title === "string" ? draft.content.title : ""}
              onChange={(event) => setContent("title", event.target.value)}
              rows={2}
              className="font-tamil text-[12px]"
              placeholder="AI Agent-னா என்ன?"
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Accent">
              <Input
                value={typeof draft.content.accent === "string" ? draft.content.accent : ""}
                onChange={(event) => setContent("accent", event.target.value)}
                className="font-tamil"
                placeholder="Agent"
              />
            </Field>
            <Field label="Accent prefix" optional>
              <Input
                value={
                  typeof draft.content.accentPrefix === "string" ? draft.content.accentPrefix : ""
                }
                onChange={(event) => setContent("accentPrefix", event.target.value)}
                className="font-tamil"
                placeholder="ஒரு"
              />
            </Field>
          </div>
          <Field label="Supporting line" optional>
            <Textarea
              value={typeof draft.content.subline === "string" ? draft.content.subline : ""}
              onChange={(event) => setContent("subline", event.target.value)}
              rows={2}
              className="font-tamil text-[12px]"
            />
          </Field>
          <Field label="Eyebrow" optional>
            <Input
              value={typeof draft.content.eyebrow === "string" ? draft.content.eyebrow : ""}
              onChange={(event) => setContent("eyebrow", event.target.value)}
              placeholder="02 — THE IDEA"
            />
          </Field>
        </div>

        {(scene.type === "concept" || points.length > 0) && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <SectionLabel>Concept points</SectionLabel>
              {points.length < 3 ? (
                <IconButton
                  label="Add point"
                  onClick={() =>
                    setPoints([
                      ...points,
                      { label: "POINT", tamil: "", detail: "" },
                    ])
                  }
                  className="h-6 w-6"
                >
                  <Plus size={13} />
                </IconButton>
              ) : null}
            </div>
            {points.length ? (
              points.map((point, index) => (
                <div
                  key={index}
                  className="space-y-2 rounded-lg border border-line/70 bg-[#111614] p-2.5"
                >
                  <div className="flex items-center gap-2">
                    <Input
                      value={point.label}
                      onChange={(event) =>
                        setPoints(
                          points.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, label: event.target.value } : item,
                          ),
                        )
                      }
                      className="h-7 flex-1 px-2 font-mono text-[10px] uppercase"
                      placeholder="KEY IDEA"
                    />
                    <IconButton
                      label="Remove point"
                      onClick={() => setPoints(points.filter((_, itemIndex) => itemIndex !== index))}
                      className="h-7 w-7 hover:border-danger/30 hover:text-danger"
                    >
                      <Trash2 size={12} />
                    </IconButton>
                  </div>
                  <Textarea
                    value={point.tamil ?? ""}
                    onChange={(event) =>
                      setPoints(
                        points.map((item, itemIndex) =>
                          itemIndex === index ? { ...item, tamil: event.target.value } : item,
                        ),
                      )
                    }
                    rows={2}
                    className="font-tamil text-[11px]"
                    placeholder="Tamil idea"
                  />
                  <Input
                    value={point.detail ?? ""}
                    onChange={(event) =>
                      setPoints(
                        points.map((item, itemIndex) =>
                          itemIndex === index ? { ...item, detail: event.target.value } : item,
                        ),
                      )
                    }
                    className="h-7 px-2 text-[10px]"
                    placeholder="Optional English detail"
                  />
                </div>
              ))
            ) : (
              <div className="rounded-lg border border-dashed border-line px-3 py-4 text-center text-[11px] text-faint">
                No points yet.
              </div>
            )}
          </div>
        )}

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <SectionLabel>Cues</SectionLabel>
            <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
              local to scene
            </span>
          </div>
          {draft.cues.length ? (
            <div className="space-y-2">
              {draft.cues.map((cue, index) => (
                <div key={index} className="rounded-lg border border-line/70 bg-[#111614] p-2.5">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[9px] text-accent">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <Input
                      type="number"
                      min={0}
                      step={0.01}
                      value={cue.start}
                      onChange={(event) => updateCue(index, { start: Number(event.target.value) })}
                      className="h-7 w-[62px] px-1.5 font-mono text-[10px]"
                      aria-label="Cue start seconds"
                    />
                    <span className="text-[9px] text-faint">→</span>
                    <Input
                      type="number"
                      min={0}
                      step={0.01}
                      value={cue.end}
                      onChange={(event) => updateCue(index, { end: Number(event.target.value) })}
                      className="h-7 w-[62px] px-1.5 font-mono text-[10px]"
                      aria-label="Cue end seconds"
                    />
                    <button
                      type="button"
                      onClick={() => removeCue(index)}
                      className="ml-auto rounded p-1 text-faint transition hover:bg-danger/10 hover:text-danger"
                      aria-label="Remove cue"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                  <Textarea
                    value={cue.text}
                    onChange={(event) => updateCue(index, { text: event.target.value })}
                    rows={2}
                    className="mt-1.5 font-tamil text-[11px]"
                    placeholder="Subtitle line"
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-line px-3 py-4 text-center text-[11px] text-faint">
              No subtitle cues for this scene.
            </div>
          )}
          <Button variant="ghost" size="sm" icon={<Plus size={13} />} onClick={addCue} className="w-full">
            Add cue
          </Button>
        </div>

        <div className="rounded-lg border border-line/70 bg-[#111614]">
          <button
            type="button"
            onClick={() => {
              if (!jsonOpen) {
                setJsonText(JSON.stringify(draft.content, null, 2));
                setJsonDirty(false);
                setJsonError(null);
              }
              setJsonOpen((value) => !value);
            }}
            className="flex w-full items-center justify-between px-3 py-2.5 text-left"
          >
            <span className="flex items-center gap-2">
              <Braces size={13} className="text-muted" />
              <span className="text-[11px] font-medium text-ink">Advanced content JSON</span>
            </span>
            {jsonOpen ? <ChevronUp size={13} className="text-faint" /> : <ChevronDown size={13} className="text-faint" />}
          </button>
          {jsonOpen ? (
            <div className="border-t border-line/60 p-2.5">
              <textarea
                value={jsonText}
                onChange={(event) => {
                  setJsonText(event.target.value);
                  setJsonDirty(true);
                  setJsonError(null);
                }}
                rows={12}
                spellCheck={false}
                className="w-full resize-y rounded-md border border-line bg-[#0d1210] p-2.5 font-mono text-[10px] leading-relaxed text-muted outline-none focus:border-accent/50"
              />
              {jsonError ? (
                <div className="mt-1.5 text-[10px] text-danger">{jsonError}</div>
              ) : (
                <div className="mt-1.5 text-[10px] leading-relaxed text-faint">
                  Editing this object overrides the copy fields above when you save. Timings are not
                  part of this document.
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-line/60 bg-panel px-3.5 py-3">
        <span className={cx("font-mono text-[9px] uppercase tracking-[0.1em]", dirty ? "text-warn" : "text-faint")}>
          {dirty ? "Unsaved changes" : "Saved"}
        </span>
        <div className="flex items-center gap-1.5">
          <Button variant="ghost" size="sm" onClick={reset} disabled={!dirty || saving}>
            Discard
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={<Save size={13} />}
            loading={saving}
            disabled={!dirty}
            onClick={() => void save()}
          >
            Save scene
          </Button>
        </div>
      </div>
    </Panel>
  );
}
