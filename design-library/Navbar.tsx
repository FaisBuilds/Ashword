import Image from "next/image";

const GITHUB_URL = "https://github.com/FaisBuilds";

const navLinkClass =
  "text-[15.5px] font-medium normal-case tracking-normal text-[var(--nav-link-color)] transition-colors duration-200 hover:text-[var(--nav-link-hover-color)] cursor-pointer bg-transparent border-0 p-0";

function scrollTo(id: string) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: "smooth" });
}

export function Navbar() {
  return (
    <header className="sticky top-3 z-50 relative flex items-center justify-between px-8 py-7 md:px-12">
      <div style={{ width: "20px" }} />
      <Image
        src="/icon.png"
        alt="Faisal logo"
        width={52}
        height={52}
        className="absolute left-8 md:left-12 top-1/2 -translate-y-1/2 object-contain"
        priority
      />
      <nav className="flex items-center gap-4 md:gap-6">
        <button onClick={() => scrollTo("home")} className={navLinkClass}>
          Home
        </button>
        <button onClick={() => scrollTo("about")} className={navLinkClass}>
          About
        </button>
        <button onClick={() => scrollTo("work")} className={navLinkClass}>
          Work
        </button>
        <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className={navLinkClass}>
          GitHub
        </a>
        <div style={{ width: "1px", height: "18px", background: "var(--nav-divider-color)" }} />
        <div className="flex flex-col gap-[7px]">
          <div style={{ width: "80px", height: "0.8px", background: "var(--nav-hamburger-color)" }} />
          <div style={{ width: "80px", height: "0.8px", background: "var(--nav-hamburger-color)" }} />
        </div>
      </nav>
    </header>
  );
}