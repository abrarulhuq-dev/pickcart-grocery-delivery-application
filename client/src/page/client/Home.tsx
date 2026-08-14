import { Feature, HeroSection,AppPromoBanner,Newletters,Category,PopularProducts } from "../../features/landing";


const Home = () => {
  return (
    <div className="min-h-screen max-w-7xl mx-auto layout-x py-12">
      <HeroSection />
      <Feature />
      <Category/>
      <PopularProducts/>
      <AppPromoBanner/>
      <Newletters/>
    </div>
  );
};

export default Home;
