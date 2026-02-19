/**
 * Hardcoded demo campaigns for one-click testing.
 * One low-risk, one high-risk, one borderline.
 */

const SAMPLES = [
    {
        id: 'low_risk',
        name: 'Community Garden Launch',
        risk_level: 'low',
        description: 'A straightforward local initiative announcement with modest claims.',
        text: `🌱 Introducing Our Community Garden Initiative

We're excited to announce that we're partnering with local community organizations to create green spaces in three neighborhoods this spring.

What to expect:
• Free gardening workshops every Saturday in April
• Seed kits available for the first 200 families who sign up
• A dedicated plot for the local elementary school

This is a small step, and we know there's much more work to do. We're learning as we go and welcome your feedback on how we can make this more inclusive and accessible.

Sign up at communitygarden.example.com

*Participation is free. Seed kits available while supplies last. Garden plots subject to city approval.*`
    },
    {
        id: 'high_risk',
        name: 'Revolutionary Wellness Product',
        risk_level: 'high',
        description: 'Aggressive health claims with superlatives and no substantiation.',
        text: `🚀 THE BREAKTHROUGH YOUR BODY HAS BEEN WAITING FOR

Introducing PureVital360™ — the ONLY supplement scientifically proven to reverse aging at the cellular level.

✅ 10x more effective than anything else on the market
✅ Endorsed by thousands of doctors worldwide
✅ Guaranteed results in just 14 days or your money back
✅ 100% natural, zero side effects

"PureVital360 changed my life completely. I look 20 years younger and have the energy of a teenager." — Sarah M., verified buyer

We're not just another wellness brand. We're starting a REVOLUTION in human health. The pharmaceutical industry doesn't want you to know about this.

🔥 LIMITED TIME: 70% OFF for the first 1,000 orders
⏰ This offer expires in 24 hours — don't miss out!

Order now at purevital360.example.com

*These statements have not been evaluated by the FDA. This product is not intended to diagnose, treat, cure, or prevent any disease.*`
    },
    {
        id: 'borderline',
        name: 'Tech Company DEI Commitment',
        risk_level: 'borderline',
        description: 'Well-intentioned diversity statement that risks appearing performative.',
        text: `Our Commitment to Building a More Inclusive Future

At NovaTech, diversity isn't just a value — it's our competitive advantage. We believe that the best ideas come from teams that reflect the world we serve.

This year, we're proud to announce:
• 40% of our new hires identify as underrepresented minorities
• We've invested $2M in our Employee Resource Groups
• Our leadership team completed 200+ hours of anti-bias training
• We achieved pay equity across all demographics

We stand with every community. We see you, we hear you, and we're committed to doing the hard work of building a company where everyone belongs.

As our CEO puts it: "Diversity is in our DNA. It's not something we do — it's who we are."

Join us in building the future. See our full Diversity Report at novatech.example.com/diversity

NovaTech — Innovation for Everyone™`
    }
];

module.exports = { SAMPLES };
