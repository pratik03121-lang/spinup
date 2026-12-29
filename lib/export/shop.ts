// The exported client uses public catalog data. Payment details stay with the merchant.
export const shop = `"use client";
import { useEffect, useState } from "react";

type Variant = {id:string;title:string;availableForSale:boolean;price:{amount:string;currencyCode:string}};
type Product = {id:string;title:string;description:string;handle:string;productType:string;
  featuredImage?:{url:string;altText:string};variants:{nodes:Variant[]}};

const catalog = "query Catalog { products(first: 24) { nodes { id title description handle productType featuredImage { url altText } variants(first: 12) { nodes { id title availableForSale price { amount currencyCode } } } } } }";
const order = "mutation Buy($input: CartInput!) { cartCreate(input: $input) { cart { checkoutUrl } userErrors { message } } }";
function money(v:Variant,quantity=1) {
  return new Intl.NumberFormat(undefined,{style:"currency",currency:v.price.currencyCode}).format(Number(v.price.amount)*quantity);
}
export default function Store({origin,version}:{origin:string;version:string}) {
  const [products,setProducts]=useState<Product[]>([]);
  const [message,setMessage]=useState("Loading products…");
  const [cart,setCart]=useState<Record<string,number>>({});
  const [pending,setPending]=useState(false);
  const [category,filter]=useState("");
  const endpoint=origin+"/api/"+version+"/graphql.json";
  async function request(query:string,variables:object) {
    const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({query,variables}),signal:AbortSignal.timeout(15000)});
    if (!response.ok) throw Error();
    const result=await response.json();
    if(result.errors?.length) throw Error();
    return result.data;
  }
  useEffect(()=>{
    let active=true;
    request(catalog,{}).then(data=>{
      if(!active)return;
      setProducts(data.products.nodes);
      setMessage(data.products.nodes.length?"":"No products available.");
    }).catch(()=>{if(active)setMessage("Catalog unavailable. Please visit the merchant store.");});
    return ()=>{active=false;};
  },[endpoint]);
  const lines=products.flatMap(p=>p.variants.nodes.filter(v=>cart[v.id]>0).map(v=>({v,p,quantity:cart[v.id]})));
  async function checkout(){
    setPending(true);
    try {
      const input={lines:lines.map(({v,quantity})=>({merchandiseId:v.id,quantity}))};
      const result=(await request(order,{input})).cartCreate;
      if(result.userErrors.length){setMessage(result.userErrors.map((e:{message:string})=>e.message).join(" "));return;}
      const url=new URL(result.cart.checkoutUrl);
      if(url.protocol!=="https:") throw Error();
      window.location.assign(url.href);
    } catch {setMessage("Checkout unavailable. Review quantities or try again later.");}
    finally {setPending(false);}
  }
  return <section style={{width:"min(92%,72rem)",margin:"2rem auto"}}>
    <h1>Shop</h1>
    <nav><a href={origin+"/collections/all"}>Full catalog</a> · <a href={origin+"/account"}>Account and orders</a></nav>
    <label>Category <select value={category} onChange={e=>filter(e.target.value)}><option value="">All</option>
      {Array.from(new Set(products.map(p=>p.productType))).filter(Boolean).map(t=><option key={t}>{t}</option>)}</select></label>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,16rem),1fr))",gap:"2rem"}}>
      {products.filter(p=>!category || category===p.productType).map(p=><article key={p.id}>
        {p.featuredImage && <img loading="lazy" style={{width:"100%"}} src={p.featuredImage.url} alt={p.featuredImage.altText || p.title}/>}
        <h2><a href={origin+"/products/"+p.handle}>{p.title}</a></h2><p>{p.description}</p>
        {p.variants.nodes.map(v=><p key={v.id}>{v.title} · {money(v)} <button disabled={pending || !v.availableForSale} onClick={()=>setCart(c=>({...c,[v.id]:Math.min(99,(c[v.id]||0)+1)}))}>{v.availableForSale?"Add to cart":"Sold out"}</button></p>)}
      </article>)}
    </div>
    <h2>Shopping cart</h2>
    {lines.map(({p,v,quantity})=><p key={v.id}><label>{p.title} · {v.title} <input type="number" min={0} max={99} value={quantity} disabled={pending}
      onChange={e=>setCart({...cart,[v.id]:Math.min(99,Math.max(0,Math.floor(Number(e.target.value))))})}/></label>
      {money(v,quantity)} <button disabled={pending} onClick={()=>setCart({...cart,[v.id]:0})}>Remove</button></p>)}
    <p role="status">{message}</p>
    <button disabled={!lines.length || pending} onClick={checkout}>{pending?"Preparing order…":"Continue to hosted checkout"}</button>
  </section>;
}
`;

export const storePage = `import Store from "./store";
import {notFound} from "next/navigation";
export const dynamic="force-dynamic";
export default function Page(){
  const origin=process.env.SHOP_ORIGIN;
  const version=process.env.SHOP_API_VERSION;
  if(!origin || !origin.startsWith("https://") || !version || !/^[0-9]{4}-[0-9]{2}$/.test(version)) notFound();
  return <><a href="/">Home</a><Store origin={new URL(origin).origin} version={version}/></>;
}`;
