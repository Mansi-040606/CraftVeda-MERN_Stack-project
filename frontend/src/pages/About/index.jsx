import { Link } from 'react-router-dom';

const principles = [
  {
    number: '01',
    title: 'The maker comes first',
    description:
      'Artisans present their own work, set their own prices and build a storefront that belongs to them.',
  },
  {
    number: '02',
    title: 'Every craft has a place',
    description:
      'Craft stories and GI records connect each tradition to the people and places that shaped it.',
  },
  {
    number: '03',
    title: 'Knowledge stays in motion',
    description:
      'Workshops, thoughtful buying and community support help skilled practices reach another generation.',
  },
];

const steps = [
  {
    number: '01',
    title: 'Meet the maker',
    description: 'Discover the artisans, their workshops and the traditions behind their work.',
  },
  {
    number: '02',
    title: 'Choose with context',
    description: 'Explore handmade pieces with a clearer connection to their craft and origin.',
  },
  {
    number: '03',
    title: 'Keep the story going',
    description: 'Shop, learn or contribute to the living traditions that make each piece possible.',
  },
];

function About() {
  return (
    <main className="min-h-screen bg-cream">
      <section className="relative isolate overflow-hidden bg-[#18372a] text-cream">
        <div className="home-hero-pattern absolute inset-0 -z-10 opacity-20" aria-hidden="true" />
        <div className="absolute -left-36 top-12 -z-10 h-80 w-80 rounded-full border border-saffron/15" aria-hidden="true" />
        <div className="absolute -right-36 -top-32 -z-10 h-[28rem] w-[28rem] rounded-full border border-cream/10" aria-hidden="true" />

        <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <p className="mx-auto inline-flex items-center gap-3 rounded-full border border-cream/15 bg-white/5 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.24em] text-cream/85 sm:text-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-saffron" aria-hidden="true" />
              A home for India&apos;s living crafts
            </p>
            <h1 className="mt-6 font-display text-5xl font-semibold leading-[1.02] text-cream sm:text-6xl lg:text-7xl">
              Tradition deserves
              <br />
              <span className="italic text-saffron">a future.</span>
            </h1>
            <p className="mx-auto mt-6 max-w-xl text-base leading-7 text-cream/75 sm:text-lg sm:leading-8">
              CraftVeda brings the work of India&apos;s artisans closer to the people who value it.
              Discover the maker, understand the craft and carry its story forward.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                to="/artisans"
                className="inline-flex items-center justify-center gap-3 rounded-sm bg-saffron px-6 py-3.5 text-sm font-bold text-ink transition hover:bg-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-saffron"
              >
                Meet the artisans
                <span aria-hidden="true">→</span>
              </Link>
              <Link
                to="/stories"
                className="inline-flex items-center justify-center rounded-sm border border-cream/25 px-6 py-3.5 text-sm font-semibold text-cream transition hover:border-saffron hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-saffron"
              >
                Read the craft stories
              </Link>
            </div>
          </div>

        </div>
      </section>

      <div className="relative z-10 mx-auto -mt-5 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-px overflow-hidden rounded-xl border border-ink/8 bg-ink/8 shadow-lg shadow-ink/5 sm:grid-cols-3">
          <div className="bg-white px-5 py-5 sm:px-7 sm:py-6">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-terracotta-dark">Discover</p>
            <p className="mt-2 font-display text-lg font-semibold text-ink">Meet the hands behind the work</p>
          </div>
          <div className="bg-white px-5 py-5 sm:px-7 sm:py-6">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-terracotta-dark">Understand</p>
            <p className="mt-2 font-display text-lg font-semibold text-ink">Learn the story of each craft</p>
          </div>
          <div className="bg-white px-5 py-5 sm:px-7 sm:py-6">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-terracotta-dark">Support</p>
            <p className="mt-2 font-display text-lg font-semibold text-ink">Help skilled traditions continue</p>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 pb-16 pt-20 sm:px-6 sm:pb-24 sm:pt-28 lg:px-8">
        <section id="our-story" className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-terracotta-dark">Our story</p>
            <h2 className="mt-3 max-w-md font-display text-3xl font-semibold leading-tight text-ink sm:text-4xl">
              A closer connection to the craft.
            </h2>
          </div>
          <div className="space-y-5 text-base leading-8 text-ink-soft">
            <p>
              The finest handmade work in India is often created by people whose names never reach
              the buyer. A block printer in Sanganer, a potter in Jaipur, a carver in Srirangapatna:
              each piece carries a technique learned over a lifetime, yet can be sold as an anonymous product.
            </p>
            <p>
              We built CraftVeda so that every listing can lead back to a real artisan, a real craft
              and a real place. Buyers find more than an object; artisans gain a storefront of their
              own, without losing the story or skill behind their work.
            </p>
            <Link
              to="/products"
              className="group inline-flex items-center gap-2 border-b border-terracotta/40 pb-1 text-sm font-semibold text-terracotta-dark transition hover:border-terracotta"
            >
              Explore handmade work
              <span className="transition-transform group-hover:translate-x-1" aria-hidden="true">→</span>
            </Link>
          </div>
        </section>

        <section className="mt-20 sm:mt-28" aria-labelledby="principles-heading">
          <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-terracotta-dark">What matters to us</p>
              <h2 id="principles-heading" className="mt-2 font-display text-3xl font-semibold text-ink sm:text-4xl">
                Craft deserves more than a shelf.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-6 text-ink-faint">
              A thoughtful marketplace can make the people, provenance and practice visible.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {principles.map((principle) => (
              <article
                key={principle.number}
                className="group rounded-xl border border-ink/8 bg-white p-6 transition duration-300 hover:-translate-y-1 hover:border-terracotta/25 hover:shadow-xl hover:shadow-ink/5 sm:p-8"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-terracotta-soft/70 font-display text-sm font-semibold text-terracotta-dark">
                  {principle.number}
                </span>
                <h3 className="mt-6 font-display text-xl font-semibold text-ink transition group-hover:text-terracotta-dark">
                  {principle.title}
                </h3>
                <p className="mt-3 text-sm leading-6 text-ink-soft">{principle.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-20 overflow-hidden rounded-xl bg-parchment sm:mt-28" aria-labelledby="journey-heading">
          <div className="grid lg:grid-cols-[0.72fr_1.28fr]">
            <div className="bg-[#18372a] px-6 py-8 text-cream sm:px-10 sm:py-12">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-saffron">From discovery to continuity</p>
              <h2 id="journey-heading" className="mt-3 font-display text-3xl font-semibold leading-tight text-cream sm:text-4xl">
                A small choice can carry a long story.
              </h2>
              <p className="mt-4 text-sm leading-7 text-cream/70">
                CraftVeda connects the people who make, learn about and care for India&apos;s craft traditions.
              </p>
              <Link
                to="/stories"
                className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-saffron transition hover:text-white"
              >
                Visit the journal <span aria-hidden="true">→</span>
              </Link>
            </div>
            <ol className="divide-y divide-ink/10 px-6 sm:px-10">
              {steps.map((step) => (
                <li key={step.number} className="flex gap-5 py-6 first:pt-8 last:pb-8 sm:gap-7 sm:py-7">
                  <span className="pt-1 font-display text-sm font-semibold text-terracotta-dark">{step.number}</span>
                  <div>
                    <h3 className="font-display text-lg font-semibold text-ink">{step.title}</h3>
                    <p className="mt-1 text-sm leading-6 text-ink-soft">{step.description}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="relative mt-20 overflow-hidden rounded-xl bg-ink px-6 py-10 text-center text-white sm:mt-28 sm:px-12 sm:py-14">
          <div className="home-hero-pattern absolute inset-0 opacity-15" aria-hidden="true" />
          <div className="relative mx-auto max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-saffron">Keep the craft close</p>
            <h2 className="mt-3 font-display text-3xl font-semibold leading-tight sm:text-4xl">
              There is more than one way to carry a tradition forward.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-white/70 sm:text-base">
              Discover a maker, read a story, verify an origin or support the work that keeps a craft alive.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link
                to="/products"
                className="rounded-sm bg-saffron px-5 py-3 text-sm font-bold text-ink transition hover:bg-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-saffron"
              >
                Explore crafts
              </Link>
              <Link
                to="/donate"
                className="rounded-sm border border-white/25 px-5 py-3 text-sm font-semibold text-white transition hover:border-saffron hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-saffron"
              >
                Support artisans
              </Link>
              <Link
                to="/verify"
                className="rounded-sm border border-white/25 px-5 py-3 text-sm font-semibold text-white transition hover:border-saffron hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-saffron"
              >
                Verify a certificate
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

export default About;
