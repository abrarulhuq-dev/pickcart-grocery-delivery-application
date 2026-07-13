import { useNavigate, useParams } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../../../hooks/useRedux";
import type { Product } from "../../../types";
import { useEffect, useState } from "react";
import { dummyProducts } from "../../../assets/assets";
import GlobalLoader from "../../../components/Global/GlobalLoader";
import BreadCrumbs from "../../../components/BreadCrumbs/BreadCrumbs";
import BackButton from "../../../components/Button/BackButton";
import DetailSection from "./DetailSection";
import Feedback from "./Feedback";
import RelatedProduct from "./RelatedProduct";

export default function ProductDetails() {
  const { id } = useParams();
  const nagivate = useNavigate();
  const dispatch = useAppDispatch();

  const item = useAppSelector((state) => state.cart.items);

  const [product, setProduct] = useState<Product | null>(null);
  const [RelatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [localQuantity, setLocalQuantity] = useState(1);

  useEffect(() => {
    setLoading(true);
    setLocalQuantity(1);
    window.scrollTo(0, 0);
    const product = dummyProducts.find((product) => product._id === id);
    setProduct(product!);
    setRelatedProducts(
      dummyProducts.filter((p) => p.category === product?.category),
    );
    setLoading(false);
  }, [id, nagivate]);

  if (loading) {
    return <GlobalLoader loading={true} />;
  }

  if (!product) return null;

  const cartItem = item.find((item) => item.product._id === product._id);
  const incart = !!cartItem;
  const displayQuantity = incart ? cartItem!.quantity : localQuantity;

  const CategoryLabel = product.category.replace(/-/g, " ");

  const handleQuantity = (type: string) => {
    if (incart) {
      if (type === "inc") {
        dispatch({ type: "cart/increaseQuantity", payload: product._id });
      } else {
        dispatch({ type: "cart/decreaseQuantity", payload: product._id });
      }
    } else {
      if (type === "inc") {
        setLocalQuantity(localQuantity + 1);
      } else {
        setLocalQuantity(Math.max(1, localQuantity - 1));
      }
    }
  };

  const handleCart = () => {
    dispatch({
      type: "cart/addToCart",
      payload: { product, quantity: localQuantity },
    });
  };

  const breadCrumbs = [
    {
      name: "Products",
      href: "/products",
    },
    {
      name: CategoryLabel,
      href: `/products?category=${product.category}`,
    },
    {
      name: product.name,
      href: `/products/${product._id}`,
    },
  ];

  return (
    <div className="max-w-7xl mx-auto layout-x py-6">
      <BreadCrumbs className="mb-6" breadcrumbs={breadCrumbs} />
      <BackButton className="mb-6" text="Back" />
      <DetailSection
        product={product}
        label={CategoryLabel}
        quantity={displayQuantity}
        iscart={incart}
        handleQuantity={handleQuantity}
        handleCart={handleCart}
      />
      {product.reviewCount > 0 && <Feedback product={product} />}
      {RelatedProducts.length > 0 && (
        <RelatedProduct relatedProducts={RelatedProducts} label={CategoryLabel} />
      )}
    </div>
  );
}
