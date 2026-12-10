import CursorGlow from "./components/CursorGlow";
import WeeklyBaitBanner from "./components/WeeklyBaitBanner";

// Set to true to bring the "bait of the week" banner back.
const SHOW_WEEKLY_BAIT = false;
import fs from "fs";
import path from "path";
import { LegalLinks } from "./components/SiteFooter";

// Every photo in public/catches is shown in the Hunt Gallery automatically.
// To add catches, drop .jpg / .jpeg / .png / .webp files into that folder.
function getCatchPhotos(): string[] {
  try {
    return fs
      .readdirSync(path.join(process.cwd(), "public", "catches"))
      .filter((file) => /\.(jpe?g|png|webp)$/i.test(file))
      // Newest first: catch-51 before catch-50 ... so new catches show straight away.
      .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))
      .map((file) => `/catches/${encodeURIComponent(file)}`);
  } catch {
    return [];
  }
}

export default function Home() {
  const catchPhotos = getCatchPhotos();

  return (
    <main className="min-h-screen overflow-hidden bg-black text-white">
      <CursorGlow />

      {/* NAVBAR */}
      <nav className="fixed left-0 top-0 z-50 w-full border-b border-green-500/20 bg-black/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-4 sm:px-6 sm:py-5">
          <h1 className="text-xl font-black tracking-[0.15em] sm:text-3xl sm:tracking-[0.2em]">
            GERONIMO <span className="text-green-500">BAITS</span>
          </h1>

          <div className="hidden gap-5 whitespace-nowrap text-sm font-bold tracking-[0.2em] md:flex lg:gap-10">
            <a href="#home" className="hover:text-green-500">
              HOME
            </a>
            <a href="#why" className="hover:text-green-500">
              WHY US
            </a>
            <a href="#gallery" className="hover:text-green-500">
              GALLERY
            </a>
            <a href="#stockists" className="font-black text-green-500 hover:text-green-300">
              STOCK US
            </a>
            <a href="#contact" className="hover:text-green-500">
              CONTACT
            </a>
          </div>

          <a
            href="#contact"
            className="shrink-0 rounded-2xl border border-green-500 px-4 py-2 text-sm font-bold text-green-500 transition hover:bg-green-500 hover:text-black sm:px-6 sm:py-3 sm:text-base"
          >
            <span className="sm:hidden">CONTACT</span>
            <span className="hidden sm:inline">CONTACT US</span>
          </a>
        </div>
      </nav>

      {/* HERO */}
      <section
        id="home"
        className="relative flex min-h-screen items-center justify-center overflow-hidden bg-black bg-cover bg-center px-6 text-center max-md:bg-[length:100%_auto] max-md:bg-[position:center_90px] max-md:bg-no-repeat"
        style={{ backgroundImage: "url('/bg-main.webp')" }}
      >
        <div className="absolute inset-0 bg-black/70"></div>

        <div className="absolute left-1/2 top-1/2 h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-green-500/20 blur-[120px]"></div>

        <div className="relative z-20 flex w-full flex-col items-center pt-72 md:pt-150">
          <p className="text-2xl tracking-[0.4em] text-green-500">
            BUILT TO HUNT
          </p>

          <h1 className="mt-6 text-6xl font-black md:text-8xl">
            GERONIMO BAITS
          </h1>

          <p className="mt-8 max-w-3xl text-xl text-gray-300">
            Handmade soft plastics built in South Africa and tested where it
            counts.
          </p>

          <div className="mt-12 flex flex-wrap justify-center gap-6">
            <a
              href="/baits"
              className="rounded-2xl bg-green-500 px-10 py-5 text-xl font-black text-black transition hover:scale-105 hover:bg-green-400"
            >
              VIEW BAITS
            </a>

            <a
              href="/baits?huntbox=true"
              className="rounded-2xl border border-green-500 bg-black/40 px-10 py-5 text-xl font-black text-green-500 backdrop-blur-md transition hover:scale-105 hover:bg-green-500 hover:text-black"
            >
              BUILD YOUR HUNT BOX
            </a>

            <a
              href="https://wa.me/27675380595"
              target="_blank"
              className="rounded-2xl border border-green-500 bg-black/40 px-10 py-5 text-xl font-black text-white backdrop-blur-md transition hover:bg-green-500 hover:text-black"
            >
              💬 CHAT WITH US
            </a>

            <a
              href="/remelt-zone"
              className="rounded-xl border border-green-500 px-8 py-4 text-xl font-black text-orange-500 transition hover:bg-green-500 hover:text-black"
            >
              ♻️ REMELT ZONE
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
            "APACHE STICKS • WARHAWKS • WARFROGS • WARCRAWS • WARGRUBS • PHANTOMS • BUILT TO HUNT •",
            "APACHE STICKS • WARHAWKS • WARFROGS • WARCRAWS • WARGRUBS • PHANTOMS • BUILT TO HUNT •",
            "APACHE STICKS • WARHAWKS • WARFROGS • WARCRAWS • WARGRUBS • PHANTOMS • BUILT TO HUNT •",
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
            <div className="relative h-[280px] overflow-hidden rounded-3xl border border-green-500/30 bg-black/60 shadow-[0_0_35px_rgba(0,255,100,0.16)] md:h-[300px] lg:h-[320px]">
              <img
                src="/about-baits.webp"
                alt="Geronimo Baits"
                className="h-full w-full object-contain transition duration-700 hover:scale-105"
              />
            </div>

            <div>
              <h3 className="text-4xl font-black">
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
                <p className="text-2xl font-black text-green-500">
                  WE MAKE IT.
                </p>

                <p className="mt-2 text-2xl font-black text-white">
                  FISH TAKE IT.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-20 grid gap-6 md:grid-cols-3">
            <div className="rounded-3xl border border-green-500/20 bg-black/60 p-8 text-center">
              <div className="text-5xl">🎯</div>
              <h3 className="mt-4 text-xl font-black">
                TESTED ON LOCAL WATERS
              </h3>
              <p className="mt-3 text-gray-400">
                Every design is proven where South African anglers fish.
              </p>
            </div>

            <div className="rounded-3xl border border-green-500/20 bg-black/60 p-8 text-center">
              <div className="text-5xl">🖐️</div>
              <h3 className="mt-4 text-xl font-black">
                HANDMADE IN SOUTH AFRICA
              </h3>
              <p className="mt-3 text-gray-400">
                Hand-poured and packed with attention to detail.
              </p>
            </div>

            <div className="rounded-3xl border border-green-500/20 bg-black/60 p-8 text-center">
              <div className="text-5xl">🔥</div>
              <h3 className="mt-4 text-xl font-black">BUILT TO HUNT</h3>
              <p className="mt-3 text-gray-400">
                Performance first. Confidence on every cast.
              </p>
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

          <div className="mt-16 grid gap-6 md:grid-cols-2 lg:grid-cols-5">
            {[
              ["100%", "HANDMADE", "Every bait is hand poured."],
              ["SA", "LOCAL", "Built in South Africa."],
              ["🎣", "TESTED", "Proven on local waters."],
              ["🔥", "BUILT TO HUNT", "Performance comes first."],
              ["24/7", "SUPPORT", "Message us anytime."],
            ].map(([stat, title, text]) => (
              <div
                key={title}
                className="rounded-3xl border border-green-500/20 bg-black/60 p-8"
              >
                <div className="text-4xl font-black text-green-500">
                  {stat}
                </div>
                <p className="mt-3 font-bold">{title}</p>
                <p className="mt-2 text-sm text-gray-400">{text}</p>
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
                "🌊",
                "MUDDY WATER",
                "Low visibility. Dark silhouettes dominate.",
                "/baits?condition=muddy",
                "HUNT MUDDY WATER BAITS",
              ],
              [
                "☀️",
                "CLEAR WATER",
                "Natural presentation and subtle action.",
                "/baits?condition=clear",
                "HUNT CLEAR WATER BAITS",
              ],
              [
                "🌅",
                "EARLY MORNING",
                "Low light means darker colours shine.",
                "/baits?condition=morning",
                "HUNT EARLY MORNING BAITS",
              ],
              [
                "☁️",
                "OVERCAST",
                "Extra visibility without being too aggressive.",
                "/baits?condition=overcast",
                "HUNT OVERCAST BAITS",
              ],
            ].map(([icon, title, text, link, button]) => (
              <div
                key={title}
                className="rounded-3xl border border-green-500/20 bg-black/60 p-8 backdrop-blur-sm transition hover:border-green-500"
              >
                <div className="mb-4 text-5xl">{icon}</div>

                <h3 className="text-2xl font-black">{title}</h3>

                <p className="mt-4 text-gray-400">{text}</p>

                <a
                  href={link}
                  className="mt-6 block rounded-xl border border-green-500 bg-black px-4 py-4 text-center font-black tracking-wide text-green-500 transition hover:bg-green-500 hover:text-black"
                >
                  {icon} {button} →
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

          <h2 className="mt-5 text-5xl font-black">THE HUNT GALLERY</h2>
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
            className="mt-10 inline-block rounded-2xl bg-green-500 px-10 py-5 text-xl font-black text-black transition hover:scale-105 hover:bg-green-400"
          >
            💬 MESSAGE US ABOUT STOCKING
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
          💬 CHAT WITH US
        </a>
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