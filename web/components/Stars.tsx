const STAR = 'M12 1.8l3 6.6 7.2.8-5.4 4.8 1.6 7.1L12 17.4l-6.4 3.7L7.2 14 1.8 9.2 9 8.4z';

export function Stars({ given }: { given: number }) {
  return (
    <span className="stars" role="img" aria-label={`${given} ${given === 1 ? 'star' : 'stars'}`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <svg key={n} viewBox="0 0 24 24" aria-hidden="true" className={n <= given ? 'lit' : undefined}>
          <path d={STAR} />
        </svg>
      ))}
    </span>
  );
}
