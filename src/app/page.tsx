import { Menu } from "@/home/Menu";
import { Rules } from "@/home/Rules";
import { Sites } from "@/home/Sites";
import { ShopProvider } from "@/home/shop";
import { Till } from "@/home/Till";
import { site } from "./meta";

export default function Home() {
  return (
    <>
      <ShopProvider>
        <div className="wide">
          <Till>
            <div className="till-intro">
              <h1>{site.headline}</h1>
              <p>Click on its texts and prices to make it yours, then paste it into any page. Your visitors choose what they want and see the price at once, and nobody has to write to you for a quote.</p>
            </div>
          </Till>
        </div>
        <Sites />
        <Rules />
      </ShopProvider>
      <Menu />
    </>
  );
}
