// components/ScreenshotLink.tsx
import Link from "next/link";
import { FaMobileAlt, FaTabletAlt, FaLaptop, FaDesktop } from "react-icons/fa";

interface ScreenshotLinkProps {
  name: string;
  path: string;
  url: string;
}

const ScreenshotLink: React.FC<ScreenshotLinkProps> = ({ name, path, url }) => {
  const iconFromName = (name: string) => {
    switch (name) {
      case "Mobile":
        return <FaMobileAlt />;
      case "Tablet":
        return <FaTabletAlt />;
      case "Laptop":
        return <FaLaptop />;
      case "Desktop":
        return <FaDesktop />;
      default:
        return <FaDesktop />;
    }
  };

  return (
    <Link
      href={`/${path}/${url}`}
      target="_blank"
      className="flex items-center whitespace-nowrap mx-2 md:mx-3 hover:text-accent-dark dark:hover:text-accent-light"
    >
      <i className="mr-1">{iconFromName(name)}</i>
      <span>{name}</span>
    </Link>
  );
};

export default ScreenshotLink;
