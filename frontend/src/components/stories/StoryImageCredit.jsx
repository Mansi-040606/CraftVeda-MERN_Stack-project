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
