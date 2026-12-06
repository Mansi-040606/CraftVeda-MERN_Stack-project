// WHERE USED: Stories index cards, Stories Detail cover, GISearch results.
// HOW USED: takes a `credit` ({creator, source, license, licenseUrl}); renders
// external photo + license links with a "Cropped for display" note, or null
// when no credit is given.
export default function StoryImageCredit({ credit, className = '' }) {
  if (!credit) return null;

  return (
    <span className={`inline-flex flex-wrap items-center gap-x-1 ${className}`}>
      <a href={credit.source} target="_blank" rel="noreferrer" className="transition hover:underline">
        Photo: {credit.creator}
      </a>
      <span aria-hidden="true">·</span>
      <a
        href={credit.licenseUrl || credit.source}
        target="_blank"
        rel="noreferrer"
        className="transition hover:underline"
      >
        {credit.license}
      </a>
      <span>· Cropped for display</span>
    </span>
  );
}
