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
The importer skips existing slugs. Assign the front page and menu manually if needed.
Images are bundled in the theme assets directory. Keep that directory when updating the theme.
Edit page sections in the ACF JSON field, retaining the array structure shown in content.json.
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
    {key:"field_portable_sections",name:"portable_sections",label:"Sections (JSON array)",type:"textarea",rows:24},
    {key:"field_portable_description",name:"portable_description",label:"Search description",type:"textarea"},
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
add_action('wp_enqueue_scripts',function(){ wp_enqueue_style('portable',get_stylesheet_uri(),[],filemtime(get_stylesheet_directory().'/style.css')); });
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
    if (isset($_POST['portable_import'])) {
      check_admin_referer('portable_import');
      if (!function_exists('update_field')) { echo '<p>Activate ACF first.</p>'; return; }
      $menu = wp_create_nav_menu('Website navigation');
      if (is_wp_error($menu)) { echo '<p>Menu already exists. Review previous import.</p>'; return; }
      foreach(portable_data()['site']['pages'] as $page) {
        if (get_page_by_path($page['slug'])) continue;
        $id = wp_insert_post(['post_type'=>'page','post_name'=>sanitize_title($page['slug']),'post_title'=>sanitize_text_field($page['title']),'post_status'=>'publish'],true);
        if (is_wp_error($id)) { echo '<p>'.esc_html($id->get_error_message()).'</p>'; continue; }
        update_post_meta($id,'portable_title',sanitize_text_field($page['seoTitle']));
        update_post_meta($id,'portable_noindex',!empty($page['seo']['noIndex']));
        update_field('field_portable_sections',wp_slash(wp_json_encode($page['sections'])),$id);
        update_field('field_portable_description',sanitize_text_field($page['seoDescription']),$id);
        if ($page['slug']==='home') { update_option('show_on_front','page'); update_option('page_on_front',$id); }
        if ($page['showInNav']) wp_update_nav_menu_item($menu,0,['menu-item-object'=>'page','menu-item-object-id'=>$id,'menu-item-type'=>'post_type','menu-item-status'=>'publish']);
      }
      set_theme_mod('nav_menu_locations',array_merge(get_nav_menu_locations(),['primary'=>$menu]));
      echo '<p>Import finished. Review Pages and navigation.</p>';
    }
    echo '<form method="post">';
    wp_nonce_field('portable_import');
    submit_button('Import and publish new pages','primary','portable_import');
    echo '</form>';
  });
});
add_filter('acf/validate_value/key=field_portable_sections',function($valid,$value){
  return is_array(json_decode($value,true)) ? $valid : 'Enter a JSON array of sections.';
},10,2);
`;

const page = `<?php
defined('ABSPATH') || exit;
get_header();
$b = portable_data()['site']['business'];
while(have_posts()): the_post();
  $sections = json_decode(get_post_meta(get_the_ID(),'portable_sections',true),true);
  if (!$sections) the_title('<h1>','</h1>');
  foreach((array)$sections as $s):
    if (!is_array($s)) continue;
    $type = $s['type'] ?? '';
    $image = $s['image'] ?? ($type==='hero' ? $b['primaryImage'] : '');
?>
<section class="block-<?php echo esc_attr($type); ?>">
  <?php if ($image): ?><img src="<?php echo esc_url(portable_asset($image)); ?>" alt="<?php echo esc_attr($s['imageAlt'] ?? $b['primaryImageAlt']); ?>"><?php endif; ?>
  <small><?php echo esc_html($s['eyebrow'] ?? ''); ?></small>
  <?php $heading = $type==='hero' ? 'h1' : 'h2'; echo '<'.$heading.'>'.esc_html(($s['title'] ?? ($type==='hero' ? $b['name'] : '')).' '.($s['emphasis'] ?? '')).'</'.$heading.'>';
  foreach(($s['body'] ?? []) as $line) echo '<p>'.esc_html($line).'</p>';
  if ($type==='gallery') foreach(($s['items'] ?? $b['images']) as $pic) echo '<img loading="lazy" src="'.esc_url(portable_asset($pic['src'])).'" alt="'.esc_attr($pic['alt']).'">';
  if ($type==='faq') foreach($b['faqs'] as $q) echo '<details><summary>'.esc_html($q['question']).'</summary>'.esc_html($q['answer']).'</details>';
  if ($type==='menu') foreach($b['menu']['sections'] as $group) {
    echo '<h3>'.esc_html($group['title']).'</h3>';
    foreach($group['items'] as $item) echo '<p>'.esc_html($item['name'].' '.$item['price'].' '.$item['description']).'</p>';
  }
  if ($type==='hours') foreach($b['hours']['days'] as $day) {
    echo '<p>'.esc_html($day['day']).' ';
    foreach(($day['periods'] ?? []) as $period) echo esc_html($period['open'].' – '.$period['close'].' ');
    echo '</p>';
  }
  if ($type==='location') echo '<a href="'.esc_url($b['contact']['googleMapsUrl']).'">'.esc_html($b['address']['street'].' '.$b['address']['city']).'</a>';
  if ($type==='contact') echo '<a href="mailto:'.esc_attr(sanitize_email($b['contact']['email'])).'">'.esc_html($b['contact']['email']).'</a>';
  if ($type==='reviews') foreach(($b['testimonials'] ?? []) as $review) echo '<blockquote>'.esc_html($review['quote'].' — '.$review['author']).'</blockquote>';
  foreach(['primary','secondary'] as $key) if (!empty($s[$key.'Href'])) echo '<a class="button" href="'.esc_url($s[$key.'Href']).'">'.esc_html($s[$key.'Label'] ?? '').'</a>';
  ?>
</section>
<?php endforeach; the_content(); endwhile; get_footer();`;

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
@media(min-width:760px){.block-hero img{width:${t.heroStyle==="split"?"48%":"100%"};float:${t.heroStyle==="split"?"right":"none"}}section{display:flow-root}}
.block-gallery{display:grid;gap:1rem;grid-template-columns:repeat(auto-fit,minmax(min(100%,18rem),1fr))}
.block-gallery :is(h2,small,p){grid-column:1/-1}
a{color:${t.accent}}.button{padding:.8em 1.2em;background:${t.accent};color:${t.accentContrast};border-radius:${radius}}
`,
    "functions.php":functions,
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
