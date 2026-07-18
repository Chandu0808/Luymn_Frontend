import amazonLogo from "../../../assets/amazon-logo.png"

export function AmazonLogo() {
  return (
    <img
      src={amazonLogo}
      alt="Amazon"
      className="h-7 w-auto sm:h-[34px]"
      style={{ maxWidth: "140px", objectFit: "contain" }}
      draggable={false}
    />
  )
}
