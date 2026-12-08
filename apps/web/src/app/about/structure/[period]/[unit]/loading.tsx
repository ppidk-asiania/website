/** Same frame as the unit page, so the footer does not jump when the page arrives. */
export default function Loading() {
  return (
    <main className="site-lists site-lists--news site-unit" aria-busy="true">
      <div className="site-lists__inner">
        <div className="site-skeleton site-skeleton--heading" />
        <div className="site-unit__box">
          <ul className="site-unit__grid">
            {Array.from({ length: 4 }, (_, i) => (
              <li key={i} className="site-unit__person">
                <div className="site-skeleton site-unit__photo" />
                <div className="site-skeleton site-skeleton--line site-skeleton--short" />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </main>
  );
}
