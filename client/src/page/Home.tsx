import AppPromoBanner from "../components/Home/AppPromoBanner";
import Category from "../components/Home/Category";
import Feature from "../components/Home/Feature";
import Hero from "../components/Home/Hero";
import Newletters from "../components/Home/Newletters";
import PopularProducts from "../components/Home/PopularProducts";

const Home = () => {
  return (
    <div className="min-h-screen max-w-7xl mx-auto layout-x py-12">
      <Hero />
      <Feature />
      <Category/>
      <PopularProducts/>
      <AppPromoBanner/>
      <Newletters/>
    </div>
  );
};

export default Home;
