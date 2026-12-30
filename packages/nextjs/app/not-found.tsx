import Link from "next/link";
import { Poster } from "~~/components/endorseai/Poster";

export default function NotFound() {
  return (
    <Poster label="Error 404" title={["Off", "track"]} description="We couldn’t find the page you requested.">
      <Link className="btn btn-primary" href="/">
        Back home ↗
      </Link>
    </Poster>
  );
}
