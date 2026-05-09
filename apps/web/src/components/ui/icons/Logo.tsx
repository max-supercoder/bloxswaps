interface LogoProps {
  width?: number;
  height?: number;
  className?: string;
}

const Logo = ({ width = 19, height = 16, className }: LogoProps) => (
  <svg
    className={className}
    fill="currentColor"
    height={height}
    viewBox="0 0 19 16"
    width={width}
    xmlns="http://www.w3.org/2000/svg"
  >
    <title>bloxswaps Logo</title>
    <path
      d="M18.37 6.373a.222.222 0 0 0 .094-.324L14.554.107c-.11-.168-.38-.131-.436.06l-.759 2.596a.243.243 0 0 1-.297.158l-4.118-1.09c-2.585-.665-6.078.886-7.642 4.857-.09.227.218.393.402.224 1.821-1.679 3.683-2.154 6.213-1.57l4.12 1.091c.127.034.202.16.166.28l-.759 2.597c-.056.191.155.354.342.263l6.583-3.2Z"
      fill="currentColor"
    />
    <path
      d="M.63 9.627a.222.222 0 0 0-.094.323l3.91 5.943c.11.168.38.131.436-.06l.759-2.596a.243.243 0 0 1 .297-.158l4.118 1.09c2.585.665 6.078-.886 7.642-4.857.09-.227-.218-.393-.402-.224-1.821 1.679-3.682 2.154-6.213 1.57l-4.12-1.091a.227.227 0 0 1-.167-.28l.76-2.597c.056-.191-.155.354-.342-.263l-6.583 3.2Z"
      fill="currentColor"
    />
  </svg>
);

export default Logo;
