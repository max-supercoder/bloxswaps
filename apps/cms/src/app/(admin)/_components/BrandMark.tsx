/**
 * The swap glyph from `apps/web/public/svg/Logo.svg`, inlined and stripped of its gradient. At
 * 28px the original gradient spans a fraction of a 195-wide artwork and resolves to one flat red,
 * so `currentColor` renders the same mark and survives a palette change.
 *
 * The `<title>` is there for the linter; `aria-hidden` wins over it, and should — the wordmark
 * sits beside this inside the same link, so announcing it again would say BloxSwaps twice.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      className={className}
      fill="currentColor"
      viewBox="0 0 36 34"
      xmlns="http://www.w3.org/2000/svg"
    >
      <title>BloxSwaps</title>
      <path d="M35.9416 13.5421C36.1934 13.4127 36.281 13.0958 36.1314 12.8555L28.2693 0.229503C28.0464 -0.12846 27.5042 -0.0501724 27.3917 0.356224L25.8644 5.8717C25.7929 6.12989 25.5253 6.28095 25.2673 6.20875L16.9836 3.89083C11.785 2.47909 4.75923 5.77507 1.61359 14.2115C1.43337 14.6949 2.05219 15.048 2.42172 14.688C6.08429 11.1206 9.82855 10.1103 14.9176 11.352L23.2039 13.6705C23.4609 13.7425 23.6112 14.0088 23.54 14.266L22.0125 19.7827C21.8999 20.1893 22.325 20.5354 22.7003 20.3426L35.9416 13.5421Z" />
      <path d="M0.263079 20.4579C0.0112225 20.5873 -0.0763839 20.9042 0.0732761 21.1445L7.93532 33.7705C8.15822 34.1285 8.70041 34.0502 8.81294 33.6438L10.3402 28.1283C10.4117 27.8701 10.6792 27.7191 10.9372 27.7913L19.221 30.1092C24.4195 31.5209 31.4454 28.2249 34.591 19.7884C34.7712 19.305 34.1523 18.9519 33.7828 19.3119C30.1203 22.8794 26.376 23.8897 21.2871 22.648L13.0007 20.3293C12.7437 20.2574 12.5933 19.9911 12.6645 19.7339L14.1922 14.2171C14.3047 13.8106 13.8796 13.4645 13.5043 13.6573L0.263079 20.4579Z" />
    </svg>
  );
}
