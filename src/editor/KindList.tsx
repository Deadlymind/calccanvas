import { type Kind, kinds } from "@/engine/config";
import { KindIcon } from "@/ui/KindIcon";
import { kindHint, kindTitle } from "./kinds";

/** Every kind of question with what it looks like and what it is for. */
export function KindList({ onPick }: { onPick: (kind: Kind) => void }) {
  return (
    <ul className="kind-list">
      {kinds.map((kind) => (
        <li key={kind}>
          <button type="button" onClick={() => onPick(kind)}>
            <KindIcon kind={kind} size={24} />
            <span>
              <strong>{kindTitle(kind)}</strong>
              <small>{kindHint(kind)}</small>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
