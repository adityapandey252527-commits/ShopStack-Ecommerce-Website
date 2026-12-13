const $=s=>document.querySelector(s);
const tokenKey="ShopStack_token",userKey="ShopStack_user";
const money=n=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format(Number(n)||0);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const token=()=>localStorage.getItem(tokenKey)||"";
async function api(url,options={}){
 const response=await fetch(url,{...options,headers:{"Content-Type":"application/json","Authorization":`Bearer ${token()}`,...(options.headers||{})}});
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(data.message||"Request failed.");
 return data;
}
function signOut(){localStorage.removeItem(tokenKey);localStorage.removeItem(userKey);location.reload();}
function message(id,text){$(id).textContent=text;}
function resetProductForm(){$("#productForm").reset();$("#productForm").elements.id.value="";$("#productFormTitle").textContent="Add product";$("#saveProductBtn").textContent="Add product";$("#cancelEditBtn").hidden=true;}
function requireAdminLogin(){ $("#loginPanel").hidden=false;$("#dashboard").hidden=true;}
async function boot(){
 if(!token()){requireAdminLogin();return;}
 try{await api("/api/admin/summary");$("#loginPanel").hidden=true;$("#dashboard").hidden=false;await Promise.all([loadSummary(),loadProducts(),loadOrders()]);}
 catch(e){if(/sign in|session expired/i.test(e.message)){requireAdminLogin();}else{requireAdminLogin();message("#loginMessage",e.message);}}
}
async function loadSummary(){const s=await api("/api/admin/summary");$("#productsCount").textContent=s.products;$("#ordersCount").textContent=s.orders;$("#usersCount").textContent=s.users;$("#salesCount").textContent=money(s.sales);}
async function loadProducts(){
 const products=await api("/api/admin/products");const tbody=$("#productsTable");
 tbody.innerHTML=products.length?products.map(p=>`<tr><td>${p.id}</td><td><strong>${esc(p.name)}</strong><br><small>${esc(p.description||"")}</small></td><td>${esc(p.category)}</td><td>${money(p.price)}</td><td>${p.stock}</td><td><div class="inline-actions"><button data-edit="${p.id}">Edit</button><button class="danger" data-delete="${p.id}">Delete</button></div></td></tr>`).join(""):'<tr><td colspan="6" class="empty">No products found.</td></tr>';
}
async function loadOrders(){
 const orders=await api("/api/admin/orders");const tbody=$("#ordersTable");
 const statuses=["Pending","Processing","Shipped","Delivered","Cancelled"];
 tbody.innerHTML=orders.length?orders.map(o=>`<tr><td>#${o.id}</td><td>${esc(o.customer_name)}<br><small>${esc(o.email)}</small></td><td>${money(o.total)}</td><td>${o.created_at?new Date(o.created_at).toLocaleDateString():"—"}</td><td>${esc(o.status||"Pending")}</td><td><div class="inline-actions"><select data-status="${o.id}">${statuses.map(s=>`<option ${s===o.status?"selected":""}>${s}</option>`).join("")}</select><button data-update-status="${o.id}">Save</button></div></td></tr>`).join(""):'<tr><td colspan="6" class="empty">No orders found.</td></tr>';
}
$("#loginForm").addEventListener("submit",async e=>{
 e.preventDefault();const f=new FormData(e.currentTarget);
 try{const r=await api("/api/auth/login",{method:"POST",body:JSON.stringify({email:f.get("email"),password:f.get("password")})});localStorage.setItem(tokenKey,r.token);localStorage.setItem(userKey,JSON.stringify(r.user));if(r.user.role!=="admin"){localStorage.removeItem(tokenKey);localStorage.removeItem(userKey);throw new Error("This account is not an admin.");}location.reload();}
 catch(err){message("#loginMessage",err.message);}
});
$("#productForm").addEventListener("submit",async e=>{
 e.preventDefault();const f=new FormData(e.currentTarget);const id=f.get("id");
 const payload={name:f.get("name"),category:f.get("category"),price:f.get("price"),stock:f.get("stock"),description:f.get("description"),image_url:f.get("image_url")};
 try{const r=await api(id?`/api/admin/products/${id}`:"/api/admin/products",{method:id?"PATCH":"POST",body:JSON.stringify(payload)});message("#productMessage",r.message);resetProductForm();await Promise.all([loadProducts(),loadSummary()]);}
 catch(err){message("#productMessage",err.message);}
});
$("#productsTable").addEventListener("click",async e=>{
 const edit=e.target.closest("[data-edit]"),del=e.target.closest("[data-delete]");
 if(edit){try{const list=await api("/api/admin/products");const p=list.find(x=>Number(x.id)===Number(edit.dataset.edit));if(!p)return;const f=$("#productForm");for(const key of ["id","name","category","price","stock","description","image_url"])f.elements[key].value=p[key]??"";$("#productFormTitle").textContent=`Edit product #${p.id}`;$("#saveProductBtn").textContent="Save changes";$("#cancelEditBtn").hidden=false;f.scrollIntoView({behavior:"smooth",block:"start"});}catch(err){message("#productMessage",err.message);}}
 if(del&&confirm("Delete this product? Products already used in orders may not be deletable.")){try{const r=await api(`/api/admin/products/${del.dataset.delete}`,{method:"DELETE"});message("#productMessage",r.message);await Promise.all([loadProducts(),loadSummary()]);}catch(err){message("#productMessage",err.message);}}
});
$("#ordersTable").addEventListener("click",async e=>{
 const btn=e.target.closest("[data-update-status]");if(!btn)return;
 const id=btn.dataset.updateStatus;const status=$(`[data-status="${id}"]`).value;
 try{const r=await api(`/api/admin/orders/${id}/status`,{method:"PATCH",body:JSON.stringify({status})});message("#ordersMessage",r.message);await Promise.all([loadOrders(),loadSummary()]);}
 catch(err){message("#ordersMessage",err.message);}
});
$("#cancelEditBtn").addEventListener("click",resetProductForm);
$("#refreshProducts").addEventListener("click",()=>loadProducts().catch(e=>message("#productMessage",e.message)));
$("#refreshOrders").addEventListener("click",()=>loadOrders().catch(e=>message("#ordersMessage",e.message)));
$("#logoutBtn").addEventListener("click",signOut);
boot().catch(e=>{requireAdminLogin();message("#loginMessage",e.message);});
