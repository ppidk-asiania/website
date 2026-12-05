import { cookies } from "next/headers";
import { PageHero } from "@/components/page-hero";
import { ListPage } from "@/components/list-filters";
import { DICTIONARIES, LANG_COOKIE, languageFrom } from "@/i18n/dictionaries";
import { isLoanOverdue } from "@website/domain/inventory";
import { catalogue, myLoans, myOffers } from "@/server/inventory";
import { getSignedInUser } from "@/server/session";
import { LoanForm } from "./loan-form";
import { MyLoans } from "./my-loans";
import { OfferForm } from "./offer-form";
import { pageMetadata } from "@/i18n/localized";

export const generateMetadata = () => pageMetadata("inventory");
export const instant = false;

export default async function InventoryPage() {
  const dictionary = DICTIONARIES[languageFrom((await cookies()).get(LANG_COOKIE)?.value)];
  const t = dictionary.inventory;
  const items = await catalogue();
  const user = await getSignedInUser();
  const today = new Date().toISOString().slice(0, 10);
  const mine = user ? await myLoans(user.uid) : [];
  const offers = user ? await myOffers(user.uid) : [];

  return (
    <ListPage hero={<PageHero title={t.title} cue={dictionary.about.scrollCue} />}>
      {items.length === 0 ? <p className="site-muted">{t.empty}</p> : null}
      <ul className="site-cards">
        {items.map((item) => (
          <li key={item.id} className="site-card">
            {item.image ? (
              // eslint-disable-next-line @next/next/no-img-element -- Storage serves sized WebP
              <img className="site-card__image" src={item.image.thumbUrl} alt="" loading="lazy" />
            ) : null}
            {item.category ? <p className="site-card__type">{item.category}</p> : null}
            <h3 className="site-card__title">{item.name}</h3>
            <p className="site-card__meta">
              {item.available > 0 ? `${item.available} ${t.available}` : t.none}
              {item.condition === "damaged" ? ` · ${t.damaged}` : ""}
            </p>
            {item.description ? <p className="site-card__meta">{item.description}</p> : null}
          </li>
        ))}
      </ul>
      {items.length > 0 ? (
        <section aria-labelledby="loan-request">
          <h2 id="loan-request">{t.request.title}</h2>
          <LoanForm
            items={items.map((i) => ({ id: i.id, name: i.name }))}
            signedIn={user !== null}
            labels={t.request}
          />
        </section>
      ) : null}
      {user ? (
        <section aria-labelledby="my-loans">
          <h2 id="my-loans">{t.mine.title}</h2>
          <MyLoans
            labels={t.mine}
            loans={mine.map((l) => ({
              id: l.id,
              item: l.itemName,
              quantity: l.quantity,
              period: `${l.from} → ${l.to}`,
              status: l.status,
              overdue: isLoanOverdue(l, today),
              note: l.status === "rejected" ? l.note : null,
            }))}
          />
        </section>
      ) : null}
      {user ? (
        <section aria-labelledby="offer-item">
          <h2 id="offer-item">{t.offer.title}</h2>
          <OfferForm labels={t.offer} />
          {offers.length > 0 ? (
            <>
              <h3>{t.offer.mine}</h3>
              <ul>
                {offers.map((o) => (
                  <li key={o.id}>
                    {o.quantity} × {o.name} · {t.offer.states[o.status]}
                    {o.status === "rejected" && o.note ? ` · ${o.note}` : ""}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </section>
      ) : null}
    </ListPage>
  );
}
