import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
export function DestinationCard({
  item,
}: {
  item: {
    id: string;
    name: string;
    country: string;
    image: string;
    description: string;
  };
}) {
  return (
    <Link className="card" href={"/destinations/" + item.id}>
      <div className="photo">
        <Image
          src={item.image}
          alt=""
          fill
          sizes="(max-width: 560px) 100vw, (max-width: 850px) 50vw, 33vw"
        />
      </div>
      <div className="card-body">
        <div className="section-head" style={{ marginBottom: 0 }}>
          <h3>
            {item.name}, {item.country}
          </h3>
          <ArrowUpRight size={17} />
        </div>
        <p>{item.description}</p>
      </div>
    </Link>
  );
}
