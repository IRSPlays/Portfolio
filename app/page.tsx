import Hero from "@/components/sections/Hero";
import Marquee from "@/components/sections/Marquee";
import TwoHalves from "@/components/sections/TwoHalves";
import Manifesto from "@/components/sections/Manifesto";
import Cyph from "@/components/sections/Cyph";
import Workbench from "@/components/sections/Workbench";
import Lineage from "@/components/sections/Lineage";
import Belt from "@/components/sections/Belt";
import Archive from "@/components/sections/Archive";
import Graveyard from "@/components/sections/Graveyard";
import Fox from "@/components/sections/Fox";
import Log from "@/components/sections/Log";
import Contact from "@/components/sections/Contact";
import { getRepos } from "@/lib/github";

export const revalidate = 86400;

export default async function Page() {
  const repos = await getRepos();
  return (
    <>
      <Hero />
      <Marquee />
      <TwoHalves />
      <Manifesto />
      <Cyph />
      <Workbench />
      <Lineage />
      <Belt />
      <Archive repos={repos} />
      <Graveyard />
      <Fox />
      <Log />
      <Contact />
    </>
  );
}
