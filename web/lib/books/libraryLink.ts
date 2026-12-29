// "Check Your Library" deep link. We only BUILD a URL here — nothing fetches
// or scrapes the library site; the user's browser opens it in a new tab.

const LIBRARY_SEARCH_URL =
  "https://yourlibrary.spydus.com/cgi-bin/spydus.exe/ENQ/OPAC/BIBENQ";

// Search text = title (anything after the first colon dropped, since library
// catalogues rarely match on long subtitles) + author. If the title starts
// with a colon, the full title is kept so we never search for nothing.
export function libraryUrl(title: string, author?: string | null): string {
  const trimmed = title.trim();
  const main = trimmed.split(":")[0].trim() || trimmed;
  const query = [main, author?.trim()].filter(Boolean).join(" ");
  return (
    `${LIBRARY_SEARCH_URL}?ENTRY=${encodeURIComponent(query)}` +
    "&ENTRY_NAME=BS&ENTRY_TYPE=K&SORTS=SQL_REL_BIB&NRECS=10" +
    // Limit to Record format = Book (hides ebooks, audio, DVDs etc.). These
    // parameters were copied from the library's own "refine" link.
    "&QRY=BIBRECFMT%3A%20BK&QRYTEXT=Record%20format%3A%20Book&QFT=RECFMT&QFV=BK"
  );
}
