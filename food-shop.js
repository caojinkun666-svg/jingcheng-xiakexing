import {foods,artUrl} from './provisions.js?v=128';

export function setupFoodShop(state,buy,clearMovement){
  const shop=document.getElementById('food-shop'), opener=document.getElementById('open-food-shop');
  const purse=shop.querySelector('output'),feedback=document.getElementById('shop-feedback');
  const cards=foods.map(food=>{
    const card=document.createElement('article');
    const img=new Image();img.src=artUrl(food.art);img.alt='';
    const name=document.createElement('h3');name.textContent=food.name;
    const gain=document.createElement('p');gain.textContent='饱食 +'+food.fill;
    const button=document.createElement('button');button.type='button';
    button.textContent=food.price+' 文 · 买一份';
    button.setAttribute('aria-label','购买'+food.name+'，'+food.price+'文');
    button.onclick=()=>{
      if(!buy(food.name))return;
      feedback.textContent=food.name+'已放入背包';
      refresh();
    };
    card.append(img,name,gain,button);shop.querySelector('.food-shelves').append(card);
    return {food,button};
  });
  function refresh(){
    purse.textContent=state().cash+' 文';
    for(const {food,button} of cards)button.disabled=state().cash<food.price;
  }
  opener.disabled=false;
  opener.onclick=()=>{
    if(document.querySelector('dialog[open]'))return;
    clearMovement();feedback.textContent='';refresh();shop.showModal();
  };
  shop.querySelector('#shop-to-pack').onclick=()=>{shop.close();document.getElementById('open-pack').click();};
  shop.addEventListener('close',clearMovement);
}
