import Feature from "../components/Home/Feature";
import Hero from "../components/Home/Hero";

const Home = () => {
  return (
    <div className="min-h-screen max-w-7xl mx-auto layout-x py-12">
      <Hero />
      <Feature />
    </div>
  );
};

export default Home;
