interface SharedIconProps {
  src: string
  size?: number
}

export function SharedIcon({ src, size = 18 }: SharedIconProps) {
  return (
    <span
      className="shared-icon"
      style={{ width: size, height: size }}
      dangerouslySetInnerHTML={{ __html: src }}
      aria-hidden="true"
    />
  )
}
