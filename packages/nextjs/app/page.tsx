import Link from "next/link";
import type { NextPage } from "next";
import styles from "~~/components/endorseai/Endorse.module.css";
import { Poster } from "~~/components/endorseai/Poster";

const Home: NextPage = () => (
  <>
    <Poster
      variant="home"
      label="AI likeness licensing"
      title={["Image", "rights"]}
      description="Athletes license their likeness to brands for AI-generated advertising, with clear terms, a fixed licence period and payment held in escrow."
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
        <h2>Upload reference images</h2>Register your profile and upload the reference images brands may use to generate
        AI ads. Your files stay off chain.
      </li>
      <li>
        <small>02 / Brands</small>
        <h2>Set the terms</h2>Describe the AI campaign, choose licence dates and put the proposed payment in escrow.
      </li>
      <li>
        <small>03 / Agreements</small>
        <h2>Keep control</h2>The athlete earns over the licence period and can revoke consent at any time. Image access
        then stops.
      </li>
    </ol>
  </>
);
export default Home;
