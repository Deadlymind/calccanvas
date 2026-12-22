import { templateIds, templates, templateTotal } from "@/engine/templates";
import "./menu.css";

const says: Record<string, string> = {
  castle: "Pictures to choose from, hours, helpers by the dozen",
  photography: "Hours, retouching, albums, a discount for big jobs",
  website: "Pages, a shop that asks for its products",
  event: "Guests, music, flowers, five percent off for a full house",
  shirts: "Volume prices, a minimum order, express when it is urgent",
  move: "Rooms, distance in steps, stairs, the piano",
};

/** The price board behind the counter: templates with what they come to as they open. */
export function Menu() {
  return (
    <section className="menu">
      <div className="wide menu-grid">
        <div className="menu-words">
          <h2>Start from one that already adds up</h2>
          <p>Each of these opens in the editor as a finished calculator. The price is what it asks for before anybody touches it.</p>
        </div>
        <ul className="menu-board">
          {templateIds
            .filter((id) => says[id])
            .map((id) => (
              <li key={id}>
                <a href={`/editor/?template=${id}`}>
                  <span className="menu-name">{templates[id].name}</span>
                  <span className="menu-dots" aria-hidden="true" />
                  <span className="menu-price" translate="no">
                    {templateTotal(id)}
                  </span>
                  <span className="menu-says">{says[id]}</span>
                </a>
              </li>
            ))}
          <li className="menu-free">
            <span className="menu-name">CalcCanvas itself</span>
            <span className="menu-dots" aria-hidden="true" />
            <span className="menu-price" translate="no">
              £0.00
            </span>
            <span className="menu-says">Free, without an account, and the source is open</span>
          </li>
        </ul>
      </div>
    </section>
  );
}
