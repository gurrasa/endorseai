import Link from "next/link";
import type { NextPage } from "next";
import styles from "~~/components/endorseai/Endorse.module.css";
import { Poster } from "~~/components/endorseai/Poster";

const Home: NextPage = () => (
  <>
    <Poster
      variant="home"
      label="Image licensing"
      title={["Image", "rights"]}
      description="Athletes and brands agree on how images can be used, for how long and at what price."
    >
      <Link href="/athlete" className="btn btn-primary">
        For athletes ↗
      </Link>
      <Link href="/company" className="btn btn-outline">
        For brands ↗
      </Link>
    </Poster>
    <ol className={styles.steps}>
      <li>
        <small>01 / Athletes</small>
        <h2>Choose your images</h2>Register your profile and upload the images you want to license. Your files stay off
        chain.
      </li>
      <li>
        <small>02 / Brands</small>
        <h2>Set the terms</h2>Describe the campaign, choose licence dates and put the proposed payment in escrow.
      </li>
      <li>
        <small>03 / Agreements</small>
        <h2>Track each licence</h2>Both sides can follow the offer and review their agreement history in one place.
      </li>
    </ol>
  </>
);
export default Home;
