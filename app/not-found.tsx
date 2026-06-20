import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="text-2xl font-semibold tracking-normal">未找到内容</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          这条资讯不存在，或尚未写入数据库。
        </p>
        <Button asChild className="mt-5">
          <Link href="/">返回首页</Link>
        </Button>
      </div>
    </main>
  );
}
