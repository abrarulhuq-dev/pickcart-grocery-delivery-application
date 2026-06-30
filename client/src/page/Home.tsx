import Category from "../components/Home/Category";
import Feature from "../components/Home/Feature";
import Hero from "../components/Home/Hero";
import PopularProducts from "../components/Home/PopularProducts";

const Home = () => {
  return (
    <div className="min-h-screen max-w-7xl mx-auto layout-x py-12">
      <Hero />
      <Feature />
      <Category/>
      <PopularProducts/>
    </div>
  );
};

export default Home;
