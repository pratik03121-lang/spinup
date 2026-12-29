import { resolveCta } from "../sites/cta";
import { catalogPage } from "../sites/industry";
import type { SiteSection } from "../sites/types";
import type { Snapshot } from "./content";
import type { Files } from "./zip";

export const wordpressGuide = `# WordPress delivery

Use a separate PHP 8.2+ WordPress host with HTTPS and a database. Back up first.
Upload the source ZIP under Appearance → Themes → Add New. Activate ACF and the theme.
The theme loads its local field group from acf-json. Sync it in ACF if you want to edit the field definitions.
On a clean installation visit Tools → Import website. Import once to create pages and the primary menu.
The importer skips existing slugs. For an older installation, use its second action to convert untouched
legacy sections into WordPress blocks; existing page content is left alone. Assign the front page and menu manually if needed.
Open Pages and edit headings, copy, images, galleries and buttons with the standard WordPress block editor.
Edit photos inside the Hero banner group; the slideshow rotates every five seconds and includes pause and navigation controls.
Edit SEO title, description and indexing in the Website SEO fields. Imported pages are standalone copies;
changes made later in this platform are not synced. Images are bundled in the theme assets directory,
so keep that directory installed when editing image blocks or updating the theme.
Set your logo in the customizer, review page URLs and configure a contact form plugin and SMTP.
Review permalink settings, privacy, SEO and mobile layouts before launch.
For store packages install WooCommerce, run its setup wizard to create shop, cart, checkout and account pages.
Review the draft products.csv and prices before using Products → Import. Configure taxes, shipping zones,
inventory, gallery images and your gateway in WooCommerce. Test sandbox orders and live payments separately.
No payment service, license, hosting or plugin is included.`;

export function wordpressContent(snapshot: Snapshot) {
  const {site,theme}=structuredClone(snapshot);
  const b=site.business;
  const catalog=catalogPage(site);
  const cta=resolveCta(site);
  for (const p of site.pages) {
    if (cta.enabled && !p.sections.some(s=>s.type==="cta")) p.sections.push({
      ...cta,id:"global-action",type:"cta",body:cta.body?[cta.body]:[],
    });
    for (const s of p.sections as SiteSection[]) {
      if (s.type==="hero") {
        if (!s.image && theme.tokens.heroImage) {s.image=theme.tokens.heroImage; s.imageAlt=theme.tokens.heroAlt;}
        if (!s.body?.length) s.body=[b.shortDescription];
        if ((s.items?.length ?? 0)<2) {
          const cover=s.image || theme.tokens.heroImage || b.primaryImage;
          s.items=[{
            id:"hero-"+s.id,src:cover,alt:s.imageAlt || (cover===theme.tokens.heroImage ? theme.tokens.heroAlt : b.primaryImageAlt) || "",caption:"",
          },...b.images.filter(image=>image.src!==cover).slice(0,4)];
        }
      }
      if (!s.body?.length && s.id==="story") s.body=b.description;
      if (!s.body?.length && s.type==="menu") s.body=[b.menu.intro];
      if (!s.body?.length && s.type==="hours") s.body=[b.hours.note];
      for (const key of ["primary","secondary"] as const) {
        const href = `${key}Href` as const, label = `${key}Label` as const;
        if (s[href]==="@contact") {s[href]=b.contact.reservationUrl;s[label] ||= b.contact.reservationLabel;}
        if (s[href]==="@directions") {s[href]=b.contact.googleMapsUrl;s[label] ||= "Directions";}
        if (s[href]==="@catalog") {s[href]=b.catalogUrl || (catalog && "/"+catalog.slug);s[label] ||= catalog?.title || "Catalog";}
      }
    }
  }
  return {site,theme};
}

const fields = {
  key:"group_portable_page",title:"Website content",active:true,
  fields:[
    {key:"field_portable_title",name:"portable_title",label:"SEO title",type:"text"},
    {key:"field_portable_description",name:"portable_description",label:"Search description",type:"textarea",rows:3},
    {key:"field_portable_noindex",name:"portable_noindex",label:"Hide this page from search engines",type:"true_false",ui:true},
  ],
  location:[[{param:"post_type",operator:"==",value:"page"}]]
};

const functions = `<?php
defined('ABSPATH') || exit;
function portable_data() {
  static $data;
  return $data ??= json_decode(file_get_contents(get_template_directory().'/content.json'), true);
}
function portable_asset($path) {
  return get_template_directory_uri().'/assets/'.ltrim($path,'/');
}
function portable_block($name,$html,$attributes=[]) {
  $attrs = $attributes ? ' '.wp_json_encode($attributes) : '';
  return '<!-- wp:'.$name.$attrs.' -->'.$html.'<!-- /wp:'.$name.' -->';
}
function portable_heading($text,$level=2) {
  $level = max(1,min(6,(int)$level));
  return portable_block('heading','<h'.$level.' class="wp-block-heading">'.esc_html($text).'</h'.$level.'>', ['level'=>$level]);
}
function portable_paragraph($text) {
  return portable_block('paragraph','<p>'.esc_html($text).'</p>');
}
function portable_image($src,$alt='') {
  if (!$src) return '';
  $html = '<figure class="wp-block-image size-large"><img src="'.esc_url(portable_asset($src)).'" alt="'.esc_attr($alt).'"/></figure>';
  return portable_block('image',$html,['sizeSlug'=>'large','linkDestination'=>'none']);
}
function portable_page_blocks($page) {
  $business = portable_data()['site']['business'];
  $blocks = '';
  foreach ((array)($page['sections'] ?? []) as $section) {
    if (!is_array($section)) continue;
    $type = sanitize_html_class($section['type'] ?? 'text');
    $inner = '';
    $eyebrow = trim((string)($section['eyebrow'] ?? ''));
    if ($eyebrow !== '') $inner .= portable_paragraph($eyebrow);
    $title = trim((string)($section['title'] ?? ''));
    if ($title === '' && $type === 'hero') $title = $business['name'] ?? '';
    if (!empty($section['emphasis'])) $title .= ($title === '' ? '' : ' ').$section['emphasis'];
    if ($title !== '') $inner .= portable_heading($title,$type === 'hero' ? 1 : 2);
    foreach ((array)($section['body'] ?? []) as $line) {
      if (trim((string)$line) !== '') $inner .= portable_paragraph((string)$line);
    }
    $image = $section['image'] ?? ($type === 'hero' ? ($business['primaryImage'] ?? '') : '');
    $slides = (array)($section['items'] ?? []);
    if ($type === 'hero' && count($slides) < 2) {
      $slides = array_merge([['src'=>$image,'alt'=>$section['imageAlt'] ?? ($business['primaryImageAlt'] ?? '')]],
        array_slice(array_values(array_filter((array)($business['images'] ?? []),function($photo) use ($image) {
          return is_array($photo) && !empty($photo['src']) && $photo['src'] !== $image;
        })),0,4));
    }
    if ($type === 'hero' && count($slides) > 1) {
      $slideBlocks = '';
      foreach ($slides as $slide) {
        if (is_array($slide)) $slideBlocks .= portable_image($slide['src'] ?? '',$slide['alt'] ?? '');
      }
      $inner .= portable_block('group','<div class="wp-block-group portable-hero-carousel">'.$slideBlocks.'</div>',['className'=>'portable-hero-carousel']);
    } elseif ($image) $inner .= portable_image($image,$section['imageAlt'] ?? ($business['primaryImageAlt'] ?? ''));
    if ($type === 'gallery') {
      foreach ((array)($section['items'] ?? $business['images'] ?? []) as $item) {
        if (is_array($item)) $inner .= portable_image($item['src'] ?? '',$item['alt'] ?? '');
      }
    }
    if ($type === 'menu') {
      foreach ((array)($business['menu']['sections'] ?? []) as $group) {
        if (!empty($group['title'])) $inner .= portable_heading($group['title'],3);
        foreach ((array)($group['items'] ?? []) as $item) {
          $text = trim(($item['name'] ?? '').' '.($item['price'] ?? '').' '.($item['description'] ?? ''));
          if ($text !== '') $inner .= portable_paragraph($text);
        }
      }
    }
    if ($type === 'hours') {
      foreach ((array)($business['hours']['days'] ?? []) as $day) {
        $periods = [];
        foreach ((array)($day['periods'] ?? []) as $period) {
          $periods[] = trim(($period['open'] ?? '').' – '.($period['close'] ?? ''));
        }
        $line = trim(($day['day'] ?? '').' '.implode(', ',array_filter($periods)));
        if ($line !== '') $inner .= portable_paragraph($line);
      }
    }
    if ($type === 'location') {
      $address = $business['address'] ?? [];
      $line = trim(implode(', ',array_filter([$address['street'] ?? '',$address['neighbourhood'] ?? '',$address['city'] ?? '',$address['region'] ?? ''])));
      if ($line !== '') $inner .= portable_paragraph($line);
      if (!empty($business['contact']['googleMapsUrl'])) {
        $inner .= portable_block('paragraph','<p><a href="'.esc_url($business['contact']['googleMapsUrl']).'">'.esc_html('Get directions').'</a></p>');
      }
    }
    if ($type === 'faq') {
      foreach ((array)($business['faqs'] ?? []) as $item) {
        if (!empty($item['question'])) $inner .= portable_heading($item['question'],3);
        if (!empty($item['answer'])) $inner .= portable_paragraph($item['answer']);
      }
    }
    if ($type === 'contact') {
      if (!empty($business['contact']['phone'])) {
        $phone = $business['contact']['phoneDisplay'] ?? $business['contact']['phone'];
        $inner .= portable_block('paragraph','<p><a href="'.esc_attr('tel:'.$business['contact']['phone']).'">'.esc_html($phone).'</a></p>');
      }
      if (!empty($business['contact']['email'])) {
        $email = sanitize_email($business['contact']['email']);
        $inner .= portable_block('paragraph','<p><a href="'.esc_attr('mailto:'.$email).'">'.esc_html($email).'</a></p>');
      }
    }
    if ($type === 'reviews') {
      foreach ((array)($business['testimonials'] ?? []) as $review) {
        $quote = trim(($review['quote'] ?? '').(!empty($review['author']) ? ' — '.$review['author'] : ''));
        if ($quote !== '') $inner .= portable_paragraph($quote);
      }
    }
    $buttons = '';
    foreach (['primary','secondary'] as $key) {
      $href = $section[$key.'Href'] ?? '';
      $label = $section[$key.'Label'] ?? '';
      if ($href && $label) {
        $button = '<div class="wp-block-button"><a class="wp-block-button__link wp-element-button" href="'.esc_url($href).'">'.esc_html($label).'</a></div>';
        $buttons .= portable_block('button',$button,['url'=>$href]);
      }
    }
    if ($buttons !== '') $inner .= portable_block('buttons','<div class="wp-block-buttons">'.$buttons.'</div>');
    $class = 'block-'.$type;
    if ($type === 'hero') {
      $heroStyle = portable_data()['theme']['tokens']['heroStyle'] ?? 'full';
      if (in_array($heroStyle,['full','split','minimal'],true)) $class .= ' block-hero--'.$heroStyle;
    }
    $innerHtml = '<div class="wp-block-group '.$class.'">'.$inner.'</div>';
    $blocks .= portable_block('group',$innerHtml,['className'=>$class]);
  }
  return $blocks;
}
function portable_legacy_blocks($post_id) {
  if (get_post_meta($post_id,'portable_blocks_migrated',true)) return false;
  $sections = json_decode((string)get_post_meta($post_id,'portable_sections',true),true);
  if (!is_array($sections) || !$sections) return false;
  return portable_page_blocks(['sections'=>$sections]);
}
add_action('after_setup_theme', function() {
  add_theme_support('title-tag');
  add_theme_support('custom-logo');
  add_theme_support('post-thumbnails');
  register_nav_menu('primary','Main navigation');
  if (portable_data()['site']['plan'] === 'pro') {
    add_theme_support('woocommerce');
    add_theme_support('wc-product-gallery-zoom');
    add_theme_support('wc-product-gallery-slider');
    add_theme_support('wc-product-gallery-lightbox');
  }
});
add_action('wp_enqueue_scripts',function(){
  wp_enqueue_style('portable',get_stylesheet_uri(),[],filemtime(get_stylesheet_directory().'/style.css'));
  if (in_array(portable_data()['site']['plan'] ?? '',['growth','pro'],true)) {
    wp_enqueue_script('portable-hero-carousel',get_template_directory_uri().'/assets/hero-carousel.js',[],'1.0',true);
  }
});
add_filter('pre_get_document_title',function($title){
  return is_page() ? (get_post_meta(get_queried_object_id(),'portable_title',true) ?: $title) : $title;
});
add_filter('wp_robots',function($robots){
  if (is_page() && get_post_meta(get_queried_object_id(),'portable_noindex',true)) $robots['noindex']=true;
  return $robots;
});
add_action('wp_head',function(){
  if (!is_page()) return;
  $desc = get_post_meta(get_queried_object_id(),'portable_description',true);
  echo '<meta name="description" content="'.esc_attr($desc).'">';
  $b = portable_data()['site']['business'];
  echo '<script type="application/ld+json">'.wp_json_encode(['@context'=>'https://schema.org','@type'=>'LocalBusiness','name'=>$b['name'],'telephone'=>$b['contact']['phone'],'url'=>home_url('/')], JSON_HEX_TAG).'</script>';
});
add_action('admin_menu',function(){
  add_management_page('Import website','Import website','manage_options','portable-import',function(){
    if (!current_user_can('manage_options')) return;
    if (isset($_POST['portable_migrate'])) {
      check_admin_referer('portable_migrate');
      $converted = 0;
      foreach (portable_data()['site']['pages'] as $page) {
        $existing = get_page_by_path($page['slug']);
        if (!$existing || trim((string)$existing->post_content) !== '' || get_post_meta($existing->ID,'portable_blocks_migrated',true)) continue;
        $sections = json_decode((string)get_post_meta($existing->ID,'portable_sections',true),true);
        if (!is_array($sections) || !$sections) continue;
        $result = wp_update_post(['ID'=>$existing->ID,'post_content'=>wp_slash(portable_page_blocks(['sections'=>$sections]))],true);
        if (is_wp_error($result)) echo '<p>'.esc_html($result->get_error_message()).'</p>';
        elseif ($result) { update_post_meta($existing->ID,'portable_blocks_migrated',1); $converted++; }
      }
      echo '<p>'.esc_html((string)$converted).' existing pages converted to editable blocks. Existing page content was not overwritten.</p>';
    }
    if (isset($_POST['portable_import'])) {
      check_admin_referer('portable_import');
      if (!function_exists('update_field')) { echo '<p>Activate ACF first.</p>'; return; }
      $menu = wp_create_nav_menu('Website navigation');
      if (is_wp_error($menu)) { echo '<p>Menu already exists. Review previous import.</p>'; return; }
      foreach(portable_data()['site']['pages'] as $page) {
        if (get_page_by_path($page['slug'])) continue;
        $id = wp_insert_post(['post_type'=>'page','post_name'=>sanitize_title($page['slug']),'post_title'=>sanitize_text_field($page['title']),'post_content'=>wp_slash(portable_page_blocks($page)),'post_status'=>'publish'],true);
        if (is_wp_error($id)) { echo '<p>'.esc_html($id->get_error_message()).'</p>'; continue; }
        update_field('field_portable_title',sanitize_text_field($page['seoTitle']),$id);
        update_field('field_portable_noindex',!empty($page['seo']['noIndex']),$id);
        update_field('field_portable_description',sanitize_text_field($page['seoDescription']),$id);
        if ($page['slug']==='home') { update_option('show_on_front','page'); update_option('page_on_front',$id); }
        if ($page['showInNav']) wp_update_nav_menu_item($menu,0,['menu-item-object'=>'page','menu-item-object-id'=>$id,'menu-item-type'=>'post_type','menu-item-status'=>'publish']);
      }
      set_theme_mod('nav_menu_locations',array_merge(get_nav_menu_locations(),['primary'=>$menu]));
      echo '<p>Import finished. Edit each page with the WordPress block editor, then review the SEO fields and navigation.</p>';
    }
    echo '<form method="post">';
    wp_nonce_field('portable_import');
    echo '<p>Imported pages use editable WordPress blocks. Existing page slugs are skipped and are not overwritten.</p>';
    submit_button('Import and publish new pages','primary','portable_import');
    echo '</form>';
    echo '<form method="post">';
    wp_nonce_field('portable_migrate');
    echo '<p>Convert older imported pages that still store sections as ACF JSON. Pages with existing WordPress content are left unchanged.</p>';
    submit_button('Convert existing pages to editable blocks','secondary','portable_migrate');
    echo '</form>';
  });
});
`;

const heroCarouselScript = `(function(){
  const reduced=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(!reduced&&"IntersectionObserver" in window){
    const reveal=new IntersectionObserver(function(entries,observer){
      entries.forEach(function(entry){
        if(entry.isIntersecting){entry.target.classList.add("is-visible");observer.unobserve(entry.target)}
      });
    },{threshold:.12,rootMargin:"0px 0px -6% 0px"});
    document.querySelectorAll("main .wp-block-group[class*='block-']:not(.block-hero)").forEach(function(section,index){
      section.classList.add("portable-reveal");
      section.style.setProperty("--reveal-delay",Math.min(index%4*80,240)+"ms");
      reveal.observe(section);
    });
  }
  document.querySelectorAll(".portable-hero-carousel").forEach(function(carousel){
    const slides=Array.from(carousel.querySelectorAll(".wp-block-image"));
    if(slides.length<2)return;
    let active=0,paused=reduced,hovered=false,focused=false,timer=null;
    const controls=document.createElement("div");
    controls.className="portable-hero-controls";
    controls.setAttribute("role","group");
    controls.setAttribute("aria-label","Banner controls");
    const dots=document.createElement("div");
    dots.className="portable-hero-dots";
    const indicators=slides.map(function(_,index){
      const dot=document.createElement("button");
      dot.type="button";
      dot.className="portable-hero-dot";
      dot.setAttribute("aria-label","Show banner image "+(index+1));
      dot.addEventListener("click",function(){show(index);restart()});
      dots.appendChild(dot);
      return dot;
    });
    const makeButton=function(label,text,handler){
      const button=document.createElement("button");
      button.type="button";
      button.className="portable-hero-control";
      button.setAttribute("aria-label",label);
      button.textContent=text;
      button.addEventListener("click",handler);
      controls.appendChild(button);
      return button;
    };
    makeButton("Previous banner image","‹",function(){show(active-1);restart()});
    controls.appendChild(dots);
    const pause=makeButton(paused?"Resume banner rotation":"Pause banner rotation",paused?"Play":"Pause",function(){
      paused=!paused;
      pause.textContent=paused?"Play":"Pause";
      pause.setAttribute("aria-label",paused?"Resume banner rotation":"Pause banner rotation");
      pause.setAttribute("aria-pressed",paused?"true":"false");
      restart();
    });
    pause.setAttribute("aria-pressed",paused?"true":"false");
    makeButton("Next banner image","›",function(){show(active+1);restart()});
    function show(index){
      active=(index+slides.length)%slides.length;
      slides.forEach(function(slide,position){
        const selected=position===active;
        slide.classList.toggle("is-active",selected);
        slide.setAttribute("aria-hidden",selected?"false":"true");
        slide.setAttribute("role","group");
        slide.setAttribute("aria-label","Image "+(position+1)+" of "+slides.length);
      });
      indicators.forEach(function(dot,position){
        if(position===active)dot.setAttribute("aria-current","true");
        else dot.removeAttribute("aria-current");
      });
    }
    function restart(){
      if(timer)window.clearInterval(timer);
      timer=null;
      if(!paused&&!hovered&&!focused&&!document.hidden)timer=window.setInterval(function(){show(active+1)},5000);
    }
    carousel.setAttribute("role","region");
    carousel.setAttribute("aria-label","Featured photos");
    carousel.setAttribute("aria-roledescription","carousel");
    const hero=carousel.closest(".block-hero")||carousel;
    hero.appendChild(controls);
    carousel.classList.add("is-ready");
    carousel.addEventListener("mouseenter",function(){hovered=true;restart()});
    carousel.addEventListener("mouseleave",function(){hovered=false;restart()});
    carousel.addEventListener("focusin",function(){focused=true;restart()});
    carousel.addEventListener("focusout",function(event){
      if(!carousel.contains(event.relatedTarget)){focused=false;restart()}
    });
    document.addEventListener("visibilitychange",restart);
    show(0);
    restart();
  });
})();
`;

const page = `<?php
defined('ABSPATH') || exit;
get_header();
while(have_posts()): the_post();
  if (trim((string)get_the_content()) !== '') the_content();
  else {
    $legacy = portable_legacy_blocks(get_the_ID());
    if ($legacy !== false) echo do_blocks($legacy);
    else the_title('<h1>','</h1>');
  }
endwhile;
get_footer();`;

export function wordpress(snapshot: Snapshot): Files {
  const t = snapshot.theme.tokens;
  const heading = ["georgia","fraunces"].includes(t.displayFont) ? "Georgia,serif" : "system-ui,sans-serif";
  const radius = /^\d+(px|rem|%)$/.test(t.radius) ? t.radius : "0";
  return {
    "style.css": `/*
Theme Name: Independent Business
Version: 1.0
Requires PHP: 8.2
*/
body{margin:auto;color:${t.ink};background:${t.background};font:1.1rem/1.65 system-ui}
header,footer,main{width:min(90%,75rem);margin:auto}section,header,footer{padding:clamp(1rem,5vw,4rem) 0}
nav ul{display:flex;gap:1rem;flex-wrap:wrap;list-style:none}h1,h2{font-size:clamp(2rem,5vw,5rem);font-family:${heading};font-weight:${t.headingWeight};line-height:1.1}
img{max-width:100%;height:auto;border-radius:${radius}}section>img{max-height:70vh;object-fit:cover}
main{padding-block:clamp(1rem,4vw,3rem)}
.block-hero{position:relative;isolation:isolate;display:flex;flex-direction:column;justify-content:center;min-height:clamp(34rem,78vh,52rem);overflow:hidden;padding:clamp(3rem,8vw,7rem);border-radius:${radius};background:${t.darkBackground};color:${t.darkInk}}
.block-hero::before{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,${t.darkBackground}ee 0%,${t.darkBackground}aa 45%,${t.darkBackground}22 100%),linear-gradient(0deg,${t.darkBackground}99,transparent 58%)}
.block-hero>.wp-block-group:not(.portable-hero-carousel),.block-hero>.wp-block-heading,.block-hero>.wp-block-paragraph,.block-hero>.wp-block-buttons{position:relative;z-index:1;max-width:48rem}
.block-hero>.wp-block-group:not(.portable-hero-carousel){width:100%}
.block-hero h1{max-width:12ch;margin:.25rem 0;font-size:clamp(3rem,8vw,7rem);line-height:.96;letter-spacing:-.04em;text-wrap:balance}
.block-hero p{max-width:42rem;color:${t.darkInk}dd;font-size:clamp(1rem,1.4vw,1.2rem)}
.block-hero .portable-hero-carousel{position:absolute!important;inset:0;z-index:-2;width:auto;height:100%;max-width:none;margin:0;padding:0;overflow:hidden;border-radius:inherit}
.portable-hero-carousel .wp-block-image{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;transition:opacity 1s ease}
.portable-hero-carousel .wp-block-image.is-active{opacity:1}
.portable-hero-carousel .wp-block-image img{width:100%;height:100%;max-width:none;object-fit:cover;transform:scale(1.055);transition:transform 6s cubic-bezier(.2,.7,.2,1)}
.portable-hero-carousel .wp-block-image.is-active img{transform:scale(1)}
.portable-hero-carousel:not(.is-ready) .wp-block-image:not(:first-child){display:none}
.block-hero--split{padding-right:54%}
.block-hero--split .portable-hero-carousel{left:48%;border-radius:0 ${radius} ${radius} 0}
.block-hero--minimal{max-width:75rem;min-height:clamp(28rem,60vh,42rem);margin-inline:auto}
.portable-hero-controls{position:absolute;right:clamp(1rem,4vw,2.5rem);bottom:clamp(1rem,4vw,2rem);z-index:3;display:flex;align-items:center;gap:.45rem;padding:.45rem;border:1px solid #ffffff55;border-radius:999px;background:#101b22a8;color:#fff;backdrop-filter:blur(14px)}
.portable-hero-control,.portable-hero-dot{display:grid;place-items:center;min-width:2.5rem;min-height:2.5rem;border:1px solid #ffffff44;border-radius:999px;background:transparent;color:inherit;font:inherit;cursor:pointer}
.portable-hero-control:hover,.portable-hero-dot:hover{background:#ffffff33}
.portable-hero-dots{display:flex;align-items:center;gap:.35rem}
.portable-hero-dot{position:relative;min-width:.55rem;width:.55rem;min-height:.55rem;height:.55rem;padding:0;overflow:hidden}
.portable-hero-dot[aria-current="true"]{width:1.8rem;border-color:${t.accent};background:${t.accent}}
.portable-hero-dot[aria-current="true"]::after{content:"";position:absolute;inset:0;background:#ffffff55;transform:scaleX(0);transform-origin:left;animation:portable-progress 5s linear}
.block-hero .portable-hero-controls{animation:portable-controls-in .6s .35s both}
.block-hero .wp-block-buttons{gap:.65rem;margin-top:1.3rem}
.block-hero .wp-block-button__link{padding:.9rem 1.4rem;border:1px solid ${t.accent};border-radius:${radius};background:${t.accent};color:${t.accentContrast};font-size:.78rem;font-weight:700;letter-spacing:.07em;text-transform:uppercase;text-decoration:none}
.block-hero .wp-block-button__link:hover{transform:translateY(-2px);filter:brightness(1.08)}
@media(min-width:760px){.block-hero--split{min-height:42rem}.block-hero--split .portable-hero-carousel{left:48%;width:52%}}
@media(max-width:759px){.block-hero--split{min-height:42rem;padding:2rem 1.5rem 22rem}.block-hero--split .portable-hero-carousel{inset:45% 0 0;width:100%;border-radius:0 0 ${radius} ${radius}}}
.portable-reveal{opacity:0;transform:translateY(1.25rem);transition:opacity .8s cubic-bezier(.2,.7,.2,1) var(--reveal-delay,0ms),transform .8s cubic-bezier(.2,.7,.2,1) var(--reveal-delay,0ms)}
.portable-reveal.is-visible{opacity:1;transform:translateY(0)}
.block-gallery{display:grid;gap:1rem;grid-template-columns:repeat(auto-fit,minmax(min(100%,18rem),1fr))}
.block-gallery :is(h2,small,p){grid-column:1/-1}
a{color:${t.accent}}.button{padding:.8em 1.2em;background:${t.accent};color:${t.accentContrast};border-radius:${radius}}
@media(prefers-reduced-motion:no-preference){.block-hero>*:not(.portable-hero-carousel):not(.portable-hero-controls){animation:portable-rise .8s both}.block-hero>*:nth-child(2){animation-delay:.1s}.block-hero>*:nth-child(3){animation-delay:.2s}.block-hero>*:nth-child(4){animation-delay:.3s}}
@media(prefers-reduced-motion:reduce){.portable-hero-carousel .wp-block-image,.portable-hero-carousel .wp-block-image img,.portable-reveal{transition:none!important;transform:none!important}.block-hero>*{animation:none!important}.portable-hero-dot[aria-current="true"]::after{animation:none!important}}
@keyframes portable-rise{from{opacity:0;transform:translateY(1.1rem)}to{opacity:1;transform:translateY(0)}}
@keyframes portable-controls-in{from{opacity:0;transform:translateY(.5rem)}to{opacity:1;transform:translateY(0)}}
@keyframes portable-progress{to{transform:scaleX(1)}}
`,
    "functions.php":functions,
    "assets/hero-carousel.js":heroCarouselScript,
    "header.php":`<!doctype html><html <?php language_attributes(); ?>><head><meta charset="<?php bloginfo('charset'); ?>"><meta name="viewport" content="width=device-width,initial-scale=1"><?php wp_head(); ?></head><body <?php body_class(); ?>><?php wp_body_open(); ?><header><?php if(has_custom_logo()) the_custom_logo(); elseif(!empty(portable_data()['site']['logo'])) echo '<img width="160" src="'.esc_url(portable_asset(portable_data()['site']['logo'])).'" alt="'.esc_attr(portable_data()['site']['business']['name']).'">'; else echo esc_html(portable_data()['site']['business']['name']); ?><nav aria-label="Main"><?php wp_nav_menu(['theme_location'=>'primary']); ?></nav></header><main>`,
    "footer.php":`</main><footer><?php echo esc_html(portable_data()['site']['footerText'] ?? get_bloginfo('name')); ?></footer><?php wp_footer(); ?></body></html>`,
    "index.php":"<?php get_header(); while(have_posts()): the_post(); the_title('<h1>','</h1>'); the_content(); endwhile; the_posts_navigation(); get_footer();",
    "page.php":page,
    "404.php":"<?php get_header(); ?><h1>Page unavailable</h1><?php get_search_form(); get_footer();",
    "acf-json/group_portable_page.json":JSON.stringify(fields,null,2),
  };
}

export function products(snapshot: Snapshot) {
  const cell = (s:string) => '"' + s.replace(/^([\s]*[=+@-])/, "'$1").replaceAll('"','""') + '"';
  return ["Type,Name,Description,Categories,Regular price,Published", ...snapshot.site.business.menu.sections.flatMap(group =>
    group.items.map(item=>["simple",item.name,item.description ?? "",group.title,/^[$£€]?\d+(\.\d{1,2})?$/.test(item.price ?? "") ? (item.price ?? "").replace(/^[$£€]/,"") : "", "0"].map(cell).join(",")))].join("\r\n");
}
