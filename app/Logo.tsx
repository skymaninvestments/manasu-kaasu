/** The wallet that is also a speech bubble, with the name beside it. */
export function Logo() {
  // eslint-disable-next-line @next/next/no-img-element -- a small drawing, nothing for next/image to resize
  return <img className="logo" src="/logo.svg" alt="Ask My Wallet" width={200} height={32} />;
}
