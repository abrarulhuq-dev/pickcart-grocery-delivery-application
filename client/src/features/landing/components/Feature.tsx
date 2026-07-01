import { heroSectionData } from "../../../assets/assets";

export default function Feature() {
  return (
    <div className="bg-white py-5 border border-app-border/80 rounded-xl">
      <div className="mx-auto layout-x">
        <div className=" grid grid-cols-2 md:grid-cols-4 gap-4">
          {heroSectionData.hero_features.map((feature, index) => (
            <div key={index} className="flex items-center gap-3 py-3">
              <div className="size-10 rounded-lg bg-app-cream flex-center">
                <feature.icon size={16} />
              </div>
              <div>
                <p className="text-sm font-semibold text-app-green">
                  {feature.title}
                </p>
                <p className="text-xs text-app-text-light">{feature.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
