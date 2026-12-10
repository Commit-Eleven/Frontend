export function MaterialIcon({ name, className = '', size, label }) {
  return (
    <span
      className={className ? `material-symbol ${className}` : 'material-symbol'}
      style={size ? { fontSize: size } : undefined}
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
      aria-label={label}
    >
      {name}
    </span>
  )
}
