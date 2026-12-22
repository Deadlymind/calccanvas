import { Menu } from "@/home/Menu";
import { Rules } from "@/home/Rules";
import { Sites } from "@/home/Sites";
import { ShopProvider } from "@/home/shop";
import { Till } from "@/home/Till";

export default function Home() {
  return (
    <>
      <ShopProvider>
        <div className="wide">
          <Till>
            <div className="till-intro">
              <h1>Let your website do the sums</h1>
              <p>Build a price calculator by clicking on it, then paste it into any page. Your visitors choose, the total follows, and nobody has to write back for a quote.</p>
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
