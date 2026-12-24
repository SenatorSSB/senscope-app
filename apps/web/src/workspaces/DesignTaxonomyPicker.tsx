import { useState } from "react";

export type DesignChoice = {
  id: string;
  path: readonly string[];
  label: string;
  immediate?: boolean;
  defaultContext?: boolean;
  tapJump?: {enabled: boolean; key: string};
};

export function DesignTaxonomyPicker({
  choices,
  label,
  value,
  onChange,
  excluded = [],
}: {
  choices: readonly DesignChoice[];
  label: string;
  value: string;
  onChange: (id: string) => void;
  excluded?: readonly string[];
}) {
  const [draftPath, setDraftPath] = useState<readonly string[]>([]);
  const selected = choices.find(choice => choice.id === value);
  const path = selected?.path ?? draftPath;
  const levels: { selected: string; options: readonly string[] }[] = [];
  const leafChoices: DesignChoice[] = [];
  let remaining = choices;
  for (let depth = 0; remaining.length > 0; depth++) {
    const direct = remaining.filter(choice => choice.path.length === depth && !choice.immediate);
    leafChoices.push(...direct);
    const options = [...new Set(remaining.flatMap(choice => choice.path[depth] ? [choice.path[depth]!] : []))];
    if (!options.length) break;
    // An immediate choice selects a map or opens an editor. Keep it clickable
    // even when it's the only category available.
    const hasBranch = remaining.some(choice => !choice.immediate || choice.path.length > depth + 1);
    const requested = path[depth];
    const choice = requested && options.includes(requested) ? requested : (!direct.length && options.length === 1 && hasBranch ? options[0]! : "");
    levels.push({ selected: choice, options });
    if (!choice || !options.includes(choice)) break;
    remaining = remaining.filter(item => item.path[depth] === choice);
  }

  function chooseContext(depth: number, context: string) {
    if (levels[depth]?.selected === context) return;
    const next = [...levels.slice(0, depth).map(level => level.selected), context];
    const branch = choices.filter(choice => next.every((part, index) => choice.path[index] === part));
    setDraftPath(branch.find(choice => choice.defaultContext)?.path ?? next);
    const immediate = branch.find(choice => choice.immediate && choice.path.length === next.length);
    onChange(immediate?.id ?? "");
  }

  return (
    <div className="design-taxonomy">
      {levels.map((level, index) => (
        <fieldset className="design-taxonomy-level" key={index}>
          <legend>{label} {index === 0 ? "category" : index === 1 ? "context" : `context ${index}`}</legend>
          <div className="design-taxonomy-options">
            {level.options.map(option => (
              <button type="button" key={option} aria-pressed={level.selected === option}
                onClick={() => chooseContext(index, option)}>
                {option}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      {leafChoices.length > 0 && (
        <fieldset className="design-taxonomy-level">
          <legend>{label}</legend>
          <div className="design-taxonomy-options">
            {leafChoices.map(choice => (
              <button type="button" key={choice.id} value={choice.id} aria-pressed={value === choice.id}
                disabled={excluded.includes(choice.id)}
                onClick={() => {
                  if (choice.id === value) return;
                  setDraftPath(choice.path);
                  onChange(choice.id);
                }}>
                {choice.label}
              </button>
            ))}
          </div>
        </fieldset>
      )}
    </div>
  );
}
