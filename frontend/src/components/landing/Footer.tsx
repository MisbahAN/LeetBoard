const Footer = () => {
  return (
    <footer className="py-12 px-4 border-t border-border">
      <div className="max-w-4xl mx-auto text-center space-y-4">
        <p className="text-muted-foreground text-sm">
          LeetBoard is university-only.
        </p>
        <p className="text-muted-foreground text-sm">
          LeetCode data is synced hourly. Manual refresh is available with a cooldown.
        </p>
        <p className="text-muted-foreground text-xs mt-6">
          © {new Date().getFullYear()} LeetBoard. All rights reserved.
        </p>
      </div>
    </footer>
  );
};

export default Footer;
