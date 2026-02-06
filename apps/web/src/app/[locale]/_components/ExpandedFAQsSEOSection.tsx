import { Link } from "@web/src/i18n/navigation";

export default function ExpandedFAQsSEOSection() {
  return (
    <section className="w-full bg-[#0F1219] pt-[280px] pb-[115px] -mt-[296px] px-9 sm:px-16 xl:px-56 2xl:px-72">
      <div className="mx-auto max-w-7xl">
        <div className="font-rubik text-base leading-[100%] space-y-8">
          {/* What is BloxSwaps? */}
          <div className="space-y-6">
            <h2 className="font-semibold text-white">What is BloxSwaps?</h2>
            <p className="font-normal text-[#CEDDFF]/66">
              BloxSwaps is the first fully automated MM2 trading website. The platform gives you
              instant access to thousands of verified knives, guns, and other MM2 weapons through a
              24/7 automated bot system.
            </p>
            <p className="font-normal text-[#CEDDFF]/66">
              BloxSwaps serves thousands of MM2 players daily who want quick, safe trades without
              dealing with scammers or wasting hours finding and negotiating with individual
              traders. The platform provides transparent pricing based on real market values, so you
              know exactly what you're trading without lowball offers or unfair deals.
            </p>
          </div>

          {/* How can I use BloxSwaps? */}
          <div className="space-y-6">
            <h3 className="font-semibold text-white">How can I use BloxSwaps?</h3>
            <p className="font-normal text-[#CEDDFF]/66">
              Using BloxSwaps is straightforward. The platform handles all the technical work while
              you focus on selecting the items you want. Here's how you can use it:
            </p>
            <ol className="list-decimal list-inside space-y-4 text-[#CEDDFF]/66">
              <li>
                {" "}
                Go to the{" "}
                <Link className="text-accent" href="/trade-mm2">
                  BloxSwaps trading page
                </Link>
                .
              </li>
              <li>Click on "Start Trading."</li>
              <li>Enter your Roblox username and click "Continue."</li>
              <li>
                If it's the correct username, select "Yes, it's me." Otherwise, try again with the
                correct username.
              </li>
              <li>
                Verify your account by copying the displayed keywords into your Roblox account's
                about section.
              </li>
              <li>Click "Verify."</li>
              <li>
                Select the items you need from our collection (You Receive) and the items you're
                going to trade (Your Offer), and then click on “Start Trade.”
              </li>
              <li>Join the bot's lobby to finalise the trade.</li>
            </ol>
            <p className="font-normal text-[#CEDDFF]/66">
              Make sure the trade is even. If you're overpaying, the rest will be converted into
              website coins that you can use in your future trades. Most trades are completed in
              under two minutes from verification to receiving your items, eliminating the hours
              spent finding traders and negotiating deals on other platforms.
            </p>
          </div>

          {/* How can I use my BloxSwaps Coins? */}
          <div className="space-y-6">
            <h3 className="font-semibold text-white">How can I use my BloxSwaps Coins?</h3>
            <p className="font-normal text-[#CEDDFF]/66">
              When trading, sometimes the trade might not be even. The value of the items you're
              giving might not match the value of the items you're receiving. BloxSwaps handles this
              automatically by converting the difference into coins that you can use in any of your
              future trades.
            </p>
            <p className="font-normal text-[#CEDDFF]/66">Using your coins is simple:</p>
            <ol className="list-decimal list-inside space-y-4 text-[#CEDDFF]/66">
              <li> Select the items you desire from our inventory.</li>
              <li>Check if the "Net Items Value" is either positive or equal to zero.</li>
              <li>Click "Start Trade."</li>
              <li>Join the bot's lobby to finalise the trade.</li>
            </ol>
            <p className="font-normal text-[#CEDDFF]/66">
              Once the trade is completed, the coins will be deducted from your balance. Any
              leftovers remain in your account and can be used in future trades. This system ensures
              you never lose value when trading items of different prices, giving you the
              flexibility to get the exact items you want without worrying about perfectly matching
              values every time.
            </p>
          </div>

          {/* Is BloxSwaps safe to use? */}
          <div className="space-y-6">
            <h3 className="font-semibold text-white">Is BloxSwaps safe to use?</h3>
            <p className="font-normal text-[#CEDDFF]/66">
              BloxSwaps operates in full compliance with Roblox's Terms of Service. Traditional
              player-to-player trading exposes you to scammers, duplicated items, and unfair deals.
              BloxSwaps removes these risks entirely through automation and verification. The bot
              handles all trades instantly with transparent pricing based on real market values, so
              you know exactly what you're getting before confirming any transaction.
            </p>
          </div>

          {/* I need help with my trade. What should I do? */}
          <div className="space-y-6">
            <h3 className="font-semibold text-white">
              I need help with my trade. What should I do?
            </h3>
            <p className="font-normal text-[#CEDDFF]/66">
              Whenever you need help, you can always reach out to us through Discord. Join our
              server and send a message explaining the issue you're experiencing, and we'll get back
              to you as soon as possible.
            </p>
          </div>

          {/* Bloxswaps - Best MM2 Value List! */}
          <div className="space-y-6">
            <h3 className="font-semibold text-white">Bloxswaps - Best MM2 Value List!</h3>
            <p className="font-normal text-[#CEDDFF]/66">
              Understanding MM2 item values is key to making good trades. At BloxSwaps, we provide
              up-to-date MM2 values based on the most reliable value lists and supply and demand.
              These lists are regularly updated to reflect the current trading market in Murder
              Mystery 2, so you’ll always know if you’re getting a fair trade.
            </p>
            <p className="font-normal text-[#CEDDFF]/66">
              From Godly knives to rare guns, we help you understand the worth of each item so you
              can trade with confidence!
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
