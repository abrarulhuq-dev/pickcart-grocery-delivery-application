import { Outlet } from "react-router-dom"
import Banner from "../components/Shared/Banner"
import Navbar from "../components/Shared/Navbar"
import Footer from "../components/Shared/Footer"

const AppLayout = () => {
  return (
    <>
     <Banner />
     <Navbar/>
     <main className="min-h-screen">
      <Outlet />
     </main>
     <Footer />
    </>
  ) 
}

export default AppLayout