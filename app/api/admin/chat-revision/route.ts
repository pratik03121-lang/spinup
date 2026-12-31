import { isAdminAuthenticated } from "@/lib/admin/auth";
import { liveChatRevision } from "@/lib/chat/live-revision";
import { liveStore } from "@/lib/chat/live-store";
import { getSite } from "@/lib/sites/store";

export async function GET(request:Request) {
  const headers={"Cache-Control":"private, no-store"};
  if(!await isAdminAuthenticated()) return new Response(null,{status:401,headers});
  if(!liveStore.available) return new Response(null,{status:503,headers});
  const scope=new URL(request.url).searchParams.get("site")??undefined;
  if(scope!==undefined) {
    if(!scope||scope.length>160) return new Response(null,{status:404,headers});
    const site=await getSite(scope);
    if(site?.id!==scope) return new Response(null,{status:404,headers});
  }
  return Response.json({revision:liveChatRevision(await liveStore.list(scope))},{headers});
}
