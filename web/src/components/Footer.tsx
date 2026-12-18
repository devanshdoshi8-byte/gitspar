import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-[#E4E4E7] bg-[#FAFAFA]">
      <div className="max-w-6xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[12px] text-[#52525B]">
        <div className="flex items-center gap-3">
          <span className="font-sans font-medium text-[#09090B]">GitSpar</span>
          <span className="text-[#D4D4D8]">/</span>
          <span>MIT License</span>
        </div>
        <div className="flex items-center gap-5">
          <Link href="/demo" className="hover:text-[#09090B] transition-colors">
            Demo
          </Link>
          <Link href="/dashboard" className="hover:text-[#09090B] transition-colors">
            Dashboard
          </Link>
          <a
            href="https://github.com/devanshdoshi8-byte/gitspar"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-[#09090B] transition-colors"
          >
            GitHub
          </a>
        </div>
      </div>
    </footer>
  );
}
