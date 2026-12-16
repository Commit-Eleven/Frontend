import './BounceLoader.css';

export function BounceLoader({ label }) {
  return (
    <span className="bounce-loader">
      <span className="bounce-loader-label">{label}</span>
      <span className="bounce-loader-dots" aria-hidden="true"><i /><i /><i /></span>
    </span>
  );
}
