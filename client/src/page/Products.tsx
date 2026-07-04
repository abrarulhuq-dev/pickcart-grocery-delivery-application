import BreadCrumbs from "../components/BreadCrumbs/BreadCrumbs";
import { ProductComponents } from "../features/product";

const Products = () => {
 

  const breadcrumbs = [{ name: " All Product", href: "/products" }];

  return (
    <div className="max-w-7xl mx-auto layout-x py-12">
      <BreadCrumbs breadcrumbs={breadcrumbs} />
      <div>
        <ProductComponents/>
      </div>
    </div>
  );
};

export default Products;
