import CursorGlow from "./components/CursorGlow";
import CartButton from "./components/CartButton";
import WeeklyBaitBanner from "./components/WeeklyBaitBanner";

// Set to true to bring the "bait of the week" banner back.
const SHOW_WEEKLY_BAIT = false;
import { LegalLinks } from "./components/SiteFooter";
import CoreRange, { type SkuInfo } from "./components/CoreRange";
import ShareButtons from "./components/ShareButtons";
import { Icon, type IconName } from "./components/Icons";
import { CORE_COLOURS, CONDITION_COLOURS, colourByCode } from "@/lib/coreRange";
import { fetchShopProducts } from "@/lib/products";
import { dailyPick, listAllCatchPhotos } from "@/lib/gallery";

// Live price + stock for the homepage bait cards. If the sheet can't be read,
// the cards still show (just without prices / sold-out badges).
async function getSkuInfo(): Promise<SkuInfo> {
  try {
    const products = await fetchShopProducts();
    return Object.fromEntries(
      products.map((p) => [p.sku, { price: Number(p.price) || 0, stock: Number(p.stockQty) || 0 }])
    );
  } catch {
    return {};
  }
}

// Rendered fresh on each visit: live stock, new uploads and today's photo mix.
export const dynamic = "force-dynamic";

export default async function Home() {
  // Hunt Gallery strip: a different mix every day, new uploads always first.
  const [allPhotos, skuInfo] = await Promise.all([listAllCatchPhotos(), getSkuInfo()]);
  const catchPhotos = dailyPick(allPhotos, 16).map((photo) => photo.url);

  return (
    <main className="min-h-screen overflow-hidden bg-black text-white">
      <CursorGlow />

      {/* NAVBAR */}
      <nav className="fixed left-0 top-0 z-50 w-full border-b border-green-500/20 bg-black/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-4 sm:px-6 sm:py-5">
          <h1 className="whitespace-nowrap text-xl font-black tracking-[0.15em] sm:text-2xl lg:text-3xl lg:tracking-[0.2em]">
            GERONIMO <span className="text-green-500">BAITS</span>
          </h1>

          <div className="hidden gap-3 whitespace-nowrap text-sm font-bold tracking-[0.06em] md:flex lg:gap-8 lg:tracking-[0.2em] xl:gap-10">
            <a href="#home" className="hover:text-green-500">
              HOME
            </a>
            <a href="#range" className="hover:text-green-500">
              BAITS
            </a>
            <a href="#why" className="hover:text-green-500">
              WHY US
            </a>
            <a href="/gallery" className="hover:text-green-500">
              GALLERY
            </a>
            <a href="#stockists" className="font-black text-green-500 hover:text-green-300">
              STOCK US
            </a>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-4">
            <a
              href="#contact"
              className="shrink-0 rounded-xl border border-green-500 px-2.5 py-3 text-xs font-bold text-green-500 transition hover:bg-green-500 hover:text-black lg:px-6 lg:py-2.5 lg:text-base"
            >
              <span className="lg:hidden">CONTACT</span>
              <span className="hidden lg:inline">CONTACT US</span>
            </a>
            <CartButton />
          </div>
        </div>
      </nav>

      {/* HERO: the Built to Hunt artwork, full width */}
      <section id="home" className="relative overflow-hidden bg-black pt-[64px] sm:pt-[81px]">
        <h1 className="sr-only">Geronimo Baits – handmade soft plastic baits, South Africa</h1>

        <div className="flex justify-center">
          <div className="relative">
            <img
              src="/hero-built-to-hunt.webp"
              alt="Geronimo Baits – Built to Hunt. We make it. Fish take it."
              className="block h-auto w-full md:max-h-[max(440px,calc(100vh-250px))] md:w-auto"
              fetchPriority="high"
            />
            {/* fade the artwork into the page */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-black to-transparent" />
            <div className="pointer-events-none absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-black to-transparent" />
            <div className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-black to-transparent" />
          </div>
        </div>

        <div className="relative z-10 mx-auto -mt-2 flex max-w-5xl flex-col items-center px-6 pb-16 text-center md:-mt-2">
          <p className="max-w-2xl font-condensed text-xl font-semibold uppercase tracking-[0.2em] text-gray-300 md:text-2xl">
            Hand-poured soft plastics · Made in SA
          </p>

          <div className="mt-8 flex w-full flex-col justify-center gap-4 sm:w-auto sm:flex-row">
            <a
              href="#range"
              data-track="shop_range"
              className="rounded-2xl bg-green-500 px-10 py-5 text-center font-condensed text-2xl font-bold uppercase tracking-wider text-black shadow-[0_0_30px_rgba(34,197,94,0.45)] transition hover:scale-105 hover:bg-green-400"
            >
              Shop the range
            </a>

            <a
              href="/baits?huntbox=true"
              data-track="hunt_box"
              className="rounded-2xl border-2 border-green-500 bg-black/50 px-10 py-5 text-center font-condensed text-2xl font-bold uppercase tracking-wider text-green-400 backdrop-blur-md transition hover:scale-105 hover:bg-green-500 hover:text-black"
            >
              Build your Hunt Box
            </a>
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-x-8 gap-y-2 font-condensed text-lg font-semibold uppercase tracking-wider">
            <a href="https://wa.me/27675380595" target="_blank" rel="noopener noreferrer" className="text-gray-300 transition hover:text-green-400">
              <Icon name="chat" className="mr-1.5 inline h-5 w-5 align-[-3px]" />Chat with us
            </a>
            <a href="/remelt-zone" className="text-orange-400 transition hover:text-orange-300">
              <Icon name="recycle" className="mr-1.5 inline h-5 w-5 align-[-3px]" />Remelt Zone
            </a>
          </div>

          {/* WEEKLY BAIT DROP */}
          {SHOW_WEEKLY_BAIT && <WeeklyBaitBanner />}
        </div>
      </section>

      {/* MOVING BAIT BANNER */}
      <section className="overflow-hidden border-y border-green-500/20 bg-black py-5">
        <div className="flex animate-marquee whitespace-nowrap">
          {[
            "WARVIPERS • WARCRAWS • WARBOMBS • APACHE STICKS • BUILT TO HUNT •",
            "WARVIPERS • WARCRAWS • WARBOMBS • APACHE STICKS • BUILT TO HUNT •",
            "WARVIPERS • WARCRAWS • WARBOMBS • APACHE STICKS • BUILT TO HUNT •",
          ].map((text, index) => (
            <span
              key={index}
              className="mx-8 text-xl font-black tracking-[0.3em] text-green-500"
            >
              {text}
            </span>
          ))}
        </div>
      </section>

      {/* CORE HUNT RANGE */}
      <section id="range" className="scroll-mt-20 px-6 py-24">
        <div className="mx-auto max-w-7xl">
          <div className="mb-12 text-center">
            <p className="font-condensed text-lg font-bold uppercase tracking-[0.4em] text-green-500">
              The core hunt range
            </p>
            <h2 className="mt-3 text-6xl uppercase md:text-7xl">
              Four baits. <span className="text-green-500">Zero filler.</span>
            </h2>
            <p className="mx-auto mt-5 max-w-2xl text-lg text-gray-300">
              Every one hand-poured in small batches and fished hard on South
              African dams before it earns a place in the range. Tap a colour to
              see it<span className="sm:hidden">, swipe for more</span>.
            </p>
          </div>

          <CoreRange info={skuInfo} />
        </div>
      </section>

      {/* SIGNATURE COLOURS */}
      <section id="colours" className="relative overflow-hidden border-y border-green-500/15 bg-gradient-to-b from-black via-green-950/25 to-black px-6 py-24">
        <div className="mx-auto max-w-7xl">
          <div className="mb-12 text-center">
            <p className="font-condensed text-lg font-bold uppercase tracking-[0.4em] text-green-500">
              Signature colours
            </p>
            <h2 className="mt-3 text-6xl uppercase md:text-7xl">
              Named for <span className="text-green-500">SA waters</span>
            </h2>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {CORE_COLOURS.map((colour) => (
              <div
                key={colour.code}
                className="group overflow-hidden rounded-3xl border border-white/10 bg-black transition hover:border-green-500/70"
              >
                <div className="relative aspect-square overflow-hidden">
                  <img
                    src={`/colours/${colour.code}.webp`}
                    alt={`${colour.name} colour close-up`}
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-110"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-black/10 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-6">
                    <h3 className="font-display text-4xl uppercase leading-none text-white">
                      {colour.name}
                    </h3>
                    {colour.was && (
                      <p className="mt-1 font-condensed text-base font-semibold uppercase tracking-wider text-gray-400">
                        ({colour.was})
                      </p>
                    )}
                  </div>
                </div>
                <div className="p-6 pt-4">
                  <p className="text-gray-300">{colour.story}</p>
                  <p className="mt-4 font-condensed text-base font-bold uppercase tracking-widest text-green-400">
                    {colour.bestFor}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* BUILT TO HUNT */}
      <section
        id="about"
        className="relative overflow-hidden bg-cover bg-no-repeat px-6 py-24"
        style={{
          backgroundImage: "url('/section-bg.webp')",
          backgroundPosition: "center 70%",
        }}
      >
        <div className="absolute inset-0 bg-black/80"></div>
        <div className="absolute inset-0 bg-gradient-to-b from-black via-black/60 to-black"></div>

        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute left-[5%] top-[10%] h-[500px] w-[500px] rounded-full bg-green-500/10 blur-[150px]"
            style={{ animation: "floatSmoke1 14s ease-in-out infinite" }}
          />

          <div
            className="absolute right-[10%] top-[20%] h-[400px] w-[400px] rounded-full bg-green-400/10 blur-[130px]"
            style={{ animation: "floatSmoke2 18s ease-in-out infinite" }}
          />

          <div
            className="absolute bottom-[10%] left-[30%] h-[350px] w-[600px] rounded-full bg-green-500/5 blur-[170px]"
            style={{ animation: "floatSmoke3 22s ease-in-out infinite" }}
          />
        </div>

        <div className="relative z-10 mx-auto max-w-7xl">
          <div className="mb-16 text-center">
            <p className="text-sm font-bold tracking-[0.4em] text-green-500">
              BUILT TO HUNT
            </p>

            <h2 className="mt-5 text-5xl font-black md:text-6xl">
              MORE THAN JUST BAITS
            </h2>
          </div>

          <div className="grid items-center gap-12 lg:grid-cols-[1.1fr_1fr]">
            <div className="grid grid-cols-2 gap-3">
              {["catch-03", "catch-31", "catch-20", "catch-23"].map((name, i) => (
                <div
                  key={name}
                  className={`overflow-hidden rounded-2xl border border-green-500/30 ${i % 2 ? "translate-y-6" : ""}`}
                >
                  <img
                    src={`/catches/${name}.webp`}
                    alt="Bass caught on Geronimo Baits"
                    className="aspect-[4/3] h-full w-full object-cover object-[50%_35%] transition duration-700 hover:scale-105"
                    loading="lazy"
                  />
                </div>
              ))}
            </div>

            <div>
              <h3 className="font-display text-4xl uppercase leading-tight tracking-wide md:text-5xl">
                Built by Anglers.
                <span className="block text-green-500">
                  Proven on the Water.
                </span>
              </h3>

              <p className="mt-6 text-lg leading-8 text-gray-300">
                Geronimo Baits started with a simple goal: create soft plastics
                that catch fish where it matters most — on South African waters.
              </p>

              <p className="mt-6 text-lg leading-8 text-gray-300">
                Every bait is hand-poured, tested and refined before it reaches
                your tackle box. We do not build baits to sit on shelves. We
                build baits that are made to hunt.
              </p>

              <p className="mt-6 text-lg leading-8 text-gray-300">
                From local farm dams to tournament waters, our mission remains
                the same:
              </p>

              <div className="mt-8 rounded-2xl border border-green-500/20 bg-black/50 p-6 text-center">
                <p className="font-display text-4xl tracking-wide text-green-500">
                  WE MAKE IT.
                </p>

                <p className="mt-1 font-display text-4xl tracking-wide text-white">
                  FISH TAKE IT.
                </p>
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* THE GERONIMO DIFFERENCE */}
      <section id="why" className="px-6 py-24 text-center">
        <div className="mx-auto max-w-6xl">
          <p className="text-sm font-bold tracking-[0.4em] text-green-500">
            THE GERONIMO DIFFERENCE
          </p>

          <h2 className="mt-4 text-5xl font-black md:text-6xl">
            WHY ANGLERS CHOOSE US
          </h2>

          <p className="mx-auto mt-6 max-w-3xl text-lg text-gray-300">
            Every bait is designed with one purpose in mind: helping anglers
            catch more fish with confidence.
          </p>

          <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {(
              [
                ["hand", "100% HAND-POURED", "Every bait is poured, cured and packed by hand in small batches."],
                ["target", "TESTED ON SA DAMS", "Fished hard on local waters before a bait or colour makes the range."],
                ["pin", "PROUDLY SOUTH AFRICAN", "Designed, made and shipped from Pretoria. Colours named for home waters."],
                ["chat", "STRAIGHT FROM THE MAKER", "Questions about a bait or rig? Message us and you talk to the guy who made it."],
              ] as [IconName, string, string][]
            ).map(([icon, title, text]) => (
              <div
                key={title}
                className="group rounded-3xl border border-green-500/20 bg-gradient-to-b from-zinc-950 to-black p-8 text-center transition hover:-translate-y-1 hover:border-green-500"
              >
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-green-500/40 bg-green-500/10 text-green-400 transition group-hover:bg-green-500 group-hover:text-black">
                  <Icon name={icon} className="h-8 w-8" />
                </div>
                <h3 className="mt-6 font-display text-2xl uppercase tracking-wide text-white">{title}</h3>
                <p className="mt-3 text-gray-400">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SA WATER CONDITIONS GUIDE */}
      <section className="px-6 py-24">
        <div className="mx-auto max-w-7xl">
          <div className="mb-16 text-center">
            <p className="text-sm font-bold tracking-[0.4em] text-green-500">
              BUILT FOR SOUTH AFRICAN WATERS
            </p>

            <h2 className="mt-4 text-5xl font-black md:text-6xl">
              WATER CONDITIONS GUIDE
            </h2>

            <p className="mx-auto mt-6 max-w-3xl text-lg text-gray-300">
              Not sure what to throw? Start with the right conditions and hunt
              the range.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {[
              [
                "waves",
                "MUDDY WATER",
                "Low visibility. Dark silhouettes dominate.",
                "/baits?condition=muddy",
                "HUNT MUDDY WATER BAITS",
              ],
              [
                "sun",
                "CLEAR WATER",
                "Natural presentation and subtle action.",
                "/baits?condition=clear",
                "HUNT CLEAR WATER BAITS",
              ],
              [
                "sunrise",
                "EARLY MORNING",
                "Low light means darker colours shine.",
                "/baits?condition=morning",
                "HUNT EARLY MORNING BAITS",
              ],
              [
                "cloud",
                "OVERCAST",
                "Extra visibility without being too aggressive.",
                "/baits?condition=overcast",
                "HUNT OVERCAST BAITS",
              ],
            ].map(([icon, title, text, link, button]) => (
              <div
                key={title}
                className="flex flex-col rounded-3xl border border-green-500/20 bg-black/60 p-8 backdrop-blur-sm transition hover:border-green-500"
              >
                <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-green-500/40 bg-green-500/10 text-green-400">
                  <Icon name={icon as IconName} className="h-7 w-7" />
                </div>

                <h3 className="font-display text-3xl uppercase tracking-wide">{title}</h3>

                <p className="mt-4 text-gray-400">{text}</p>

                <p className="mt-6 font-condensed text-sm font-bold uppercase tracking-widest text-gray-500">
                  Throw these colours
                </p>
                <div className="mb-6 mt-3 space-y-2">
                  {(CONDITION_COLOURS[link.split("=")[1]] || []).map((code) => {
                    const colour = colourByCode(code);
                    if (!colour) return null;
                    return (
                      <div key={code} className="flex items-center gap-3">
                        <img
                          src={`/colours/${code}.webp`}
                          alt=""
                          className="h-9 w-9 rounded-full border border-white/20 object-cover"
                          loading="lazy"
                        />
                        <span className="font-condensed text-lg font-bold uppercase tracking-wide text-white">
                          {colour.name}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <a
                  href={link}
                  data-track="water_guide"
                  className="mt-auto block rounded-xl border border-green-500 bg-black px-4 py-4 text-center font-black tracking-wide text-green-500 transition hover:bg-green-500 hover:text-black"
                >
                  {button} →
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* GALLERY */}
      <section id="gallery" className="overflow-hidden bg-black px-6 py-24">
        <div className="mb-14 text-center">
          <p className="text-sm font-bold tracking-[0.4em] text-green-500">
            ON THE WATER
          </p>

          <h2 className="mt-5 text-5xl font-black md:text-6xl">THE HUNT GALLERY</h2>
        </div>

        <div className="overflow-hidden">
          <div
            className="flex w-max animate-gallery gap-6"
            // Same scrolling speed however many photos there are (~4s each).
            style={{ animationDuration: `${Math.max(catchPhotos.length, 5) * 4}s` }}
          >
            {[...catchPhotos, ...catchPhotos].map((image, index) => (
              <div
                key={index}
                className="h-[360px] w-[260px] flex-none overflow-hidden rounded-3xl border border-green-500/20 bg-black shadow-[0_0_25px_rgba(0,255,100,0.08)]"
              >
                <img
                  src={image}
                  alt="Fish caught on a Geronimo bait"
                  decoding="async"
                  className="h-full w-full object-cover object-center transition duration-500 hover:scale-105"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="mt-12 text-center">
          <a
            href="/gallery"
            data-track="view_gallery"
            className="inline-block rounded-2xl border-2 border-green-500 px-10 py-4 font-condensed text-xl font-bold uppercase tracking-wider text-green-400 transition hover:bg-green-500 hover:text-black"
          >
            View all {allPhotos.length} catches →
          </a>
        </div>
      </section>

      {/* STOCKISTS: tackle shops that want to stock Geronimo */}
      <section
        id="stockists"
        className="scroll-mt-24 border-y border-green-500/20 bg-gradient-to-b from-black via-green-950/30 to-black px-6 py-24"
      >
        <div className="mx-auto max-w-4xl rounded-3xl border border-green-500/40 bg-black/70 p-8 text-center md:p-12">
          <p className="text-sm font-bold tracking-[0.35em] text-green-500">
            FOR TACKLE SHOPS
          </p>

          <h2 className="mt-4 text-4xl font-black md:text-5xl">
            OWN A FISHING SHOP?
            <br />
            <span className="text-green-500">STOCK GERONIMO.</span>
          </h2>

          <p className="mx-auto mt-6 max-w-2xl text-lg text-gray-300">
            Handmade South African soft plastics your customers will come back
            for. We supply tackle shops at dealer prices, with ready-to-hang
            packs in our core colours.
          </p>

          <div className="mx-auto mt-8 grid max-w-2xl gap-4 text-left sm:grid-cols-3">
            {[
              ["DEALER PRICING", "Wholesale prices for shops"],
              ["CORE RANGE", "Proven baits and colours"],
              ["DIRECT SUPPLY", "Order straight from the maker"],
            ].map(([title, text]) => (
              <div key={title} className="rounded-2xl border border-green-500/20 bg-black/60 p-4">
                <p className="font-black text-green-500">{title}</p>
                <p className="mt-1 text-sm text-gray-400">{text}</p>
              </div>
            ))}
          </div>

          <a
            href={`https://wa.me/27675380595?text=${encodeURIComponent(
              "Hi Geronimo Baits, I own a fishing shop and I'm interested in stocking your baits.\n\nShop name:\nTown:\nMy name:"
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            data-track="stockist_enquiry"
            className="mt-10 inline-block rounded-2xl bg-green-500 px-10 py-5 text-xl font-black text-black transition hover:scale-105 hover:bg-green-400"
          >
            <Icon name="chat" className="mr-2 inline h-6 w-6 align-[-4px]" />MESSAGE US ABOUT STOCKING
          </a>

          <p className="mt-4 text-sm text-gray-500">
            Prefer email?{" "}
            <a
              href="mailto:geronimocustombaits@gmail.com?subject=Stocking%20Geronimo%20Baits"
              className="text-green-500 underline hover:text-green-400"
            >
              geronimocustombaits@gmail.com
            </a>
          </p>
        </div>
      </section>

      {/* CONTACT */}
      <section id="contact" className="bg-black px-6 py-24 text-center">
        <h2 className="text-5xl font-black text-green-500">NEED HELP?</h2>

        <p className="mx-auto mt-5 max-w-2xl text-xl text-gray-300">
          Message us for custom colours, bulk orders, stock questions, or help
          with your order.
        </p>

        <a
          href="https://wa.me/27675380595"
          target="_blank"
          className="mt-10 inline-block rounded-2xl bg-green-500 px-10 py-5 text-xl font-black text-black transition hover:bg-green-400"
        >
          <Icon name="chat" className="mr-2 inline h-6 w-6 align-[-4px]" />CHAT WITH US
        </a>
      </section>

      {/* SHARE */}
      <section className="border-t border-green-500/20 bg-black px-6 py-16 text-center">
        <p className="font-condensed text-lg font-bold uppercase tracking-[0.4em] text-green-500">Know an angler?</p>
        <h2 className="mt-3 text-4xl uppercase md:text-5xl">
          Share the <span className="text-green-500">hunt</span>
        </h2>
        <ShareButtons className="mt-8" />
      </section>

      {/* FOOTER */}
      <footer className="border-t border-green-500/20 bg-black px-6 py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-8 md:flex-row">
          <div>
            <h3 className="text-2xl font-black tracking-[0.2em]">
              GERONIMO <span className="text-green-500">BAITS</span>
            </h3>

            <div className="mt-3 flex items-center gap-3 text-gray-400">
              <span className="text-2xl">🇿🇦</span>
              <span>Handmade in South Africa</span>
            </div>
          </div>

          <div className="text-center">
            <p className="mb-4 text-sm font-bold tracking-[0.35em] text-green-500">
              FOLLOW THE HUNT
            </p>

            <div className="flex justify-center gap-8 text-sm font-bold tracking-[0.2em] text-gray-300">
              <a
                href="https://www.facebook.com/Geronimobaits"
                target="_blank"
                className="transition hover:text-green-500"
              >
                FACEBOOK
              </a>

              <a
                href="https://www.instagram.com/geronimobaits/"
                target="_blank"
                className="transition hover:text-green-500"
              >
                INSTAGRAM
              </a>
            </div>
          </div>

          <div className="text-center text-sm text-gray-500">
            © 2026 Geronimo Baits
            <br />
            Built to Hunt.
          </div>
        </div>

        <LegalLinks className="mt-8 border-t border-white/5 pt-6" />
      </footer>
    </main>
  );
}