import { SiFacebook, SiInstagram, SiYoutube } from "@icons-pack/react-simple-icons";
import Logo from "../Global/logo";
import { Mail, MapPin, Phone } from "lucide-react";

export default function Footer() {
  const links = [
    {
      title: "Quick Links",
      items: [
        { name: "All Products", href: "#" },
        { name: "Flash Deals", href: "#" },
        { name: "Track Order", href: "#" },
        { name: "Delivery Partner", href: "#" },
      ],
    },
    {
      title: "Company",
      items: [
        { name: "About Us", href: "#" },
        { name: "Careers", href: "#" },
        { name: "Blog", href: "#" },
        { name: "Contact", href: "#" },
      ],
    },
    {
      title: "Support",
      items: [
        { name: "Help Center", href: "#" },
        { name: "Terms & Conditions", href: "#" },
        { name: "Privacy Policy", href: "#" },
        { name: "Support Policy", href: "#" },
      ],
    },
  ];
  return (
    <footer className="bg-app-primary-dark layout-x py-12">
      <div className="max-w-7xl mx-auto  ">
        <div className="flex flex-col lg:flex-row gap-16 pb-12">
          <div className="flex-1 max-w-full lg:max-w-100">
            <div className="mb-6">
              <Logo NameclassName="text-white" footer={true} />
            </div>
            <p className="text-sm leading-7 text-white/70 mb-7 max-w-80">
              We are a team of experienced designers and developers who are
              passionate about creating beautiful and functional websites.
            </p>
            <div className="flex gap-4">
              <a
                href="#"
                className="size-9 rounded-full bg-zinc-100 border border-zinc-200 flex items-center justify-center hover:bg-zinc-50 transition-colors"
              >
               <SiInstagram className="text-app-primary size-4" />
              </a>
              {/* <a
                href="#"
                className="size-9 rounded-full bg-zinc-100 border border-zinc-200 flex items-center justify-center hover:bg-zinc-50 transition-colors"
              >
               <SiInstagram className="text-app-primary size-4" />
              </a> */}
              <a
                href="#"
                className="size-9 rounded-full bg-zinc-100 border border-zinc-200 flex items-center justify-center hover:bg-zinc-50 transition-colors"
              >
               <SiYoutube className="text-app-primary size-4" />
              </a>
              <a
                href="#"
                className="size-9 rounded-full bg-zinc-100 border border-zinc-200 flex items-center justify-center hover:bg-zinc-50 transition-colors"
              >
               <SiFacebook className="text-app-primary size-4 "/>
              </a>
            </div>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap flex-1 justify-between gap-8 w-full max-w-3xl">
            {links.map((link, index) => (
              <div key={index}>
                <h3 className="text-base font-medium text-white mb-6">
                  {link.title}
                </h3>
                <ul className="flex flex-col gap-3 list-none">
                  {link.items.map((item, itemIndex) => (
                    <li key={itemIndex}>
                      <a
                        href={item.href}
                        className="text-sm text-white/70 hover:text-white transition-colors"
                      >
                        {item.name}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col md:flex-row justify-center  gap-6 md:gap-16 py-9 max-w-4xl mx-auto">
          <div className="flex items-start gap-2.5 ">
            <div className="size-8 rounded-lg bg-zinc-100 border border-zinc-200 flex items-center justify-center">
             <MapPin className="text-app-primary size-4" />
            </div>
            <div>
              <h4 className="text-base font-medium text-white mb-0.5">
                Address
              </h4>
              <p className="text-sm text-white/70 leading-relaxed">
                548 Market Street, Suite 410
                <br />
                San Francisco, United States
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5 ">
            <div className="size-8 rounded-lg bg-zinc-100 border border-zinc-200 flex items-center justify-center">
              <Phone className="text-app-primary size-4" />
            </div>
            <div>
              <h4 className="text-base font-medium text-white mb-0.5">Phone</h4>
              <p className="text-sm text-white/70 leading-relaxed">
                +1 (55) 123-4567
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <div className="size-8 rounded-lg bg-zinc-100 border border-zinc-200 flex items-center justify-center">
              <Mail className="text-app-primary size-4" />
            </div>
            <div>
              <h4 className="text-base font-medium text-white mb-0.5">Email</h4>
              <p className="text-sm text-white/70 leading-relaxed">
                contact@pickcart.com
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col md:flex-row justify-center items-center gap-4 py-4 border-t border-app-border">
          <p className="text-sm text-white/70">
            &copy; {new Date().getFullYear()} PrebuiltUI. All Right Reserved.
          </p>
        </div>
      </div>
     
    </footer>
  );
}
