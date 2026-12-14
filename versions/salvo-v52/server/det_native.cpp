// Same scripted run as test_determinism.mjs, natively: prints the checksum every 60 ticks.
#include <cmath>
#include <cstdio>
extern "C" {
void sim_set_map(int); void sim_set_mode(int); void sim_set_class(int, int, int, int, int, int, int); void sim_set_gear(int, int, int);
void sim_init(unsigned, int, int, int, int); void sim_spectate(int); void sim_set_time_limit(float);
void sim_input(float, float, int, int, int, int, int, float, float, float); void sim_input2(int, int, int, int, int); void sim_throw();
void sim_tick(); void sim_clear_events(); unsigned sim_checksum();
}
int main(int argc, char** argv) {
  int mode = argc > 1 ? atoi(argv[1]) : 0, map = argc > 2 ? atoi(argv[2]) : 0;
  sim_set_map(map); sim_set_mode(mode); sim_set_class(0, 4, 3, 0, 9, 2, 1); sim_set_gear(1, 1, 0);
  sim_init(1234567, 5, 6, 1, 30); sim_spectate(0); sim_set_time_limit(600);
  for (int t = 0; t < 3600;) {
    sim_clear_events();
    double a = t * 0.05;
    sim_input((float)sin(a), (float)cos(a * 0.7), t % 97 == 0, 1, t % 40 < 18, t % 300 == 0, t % 200 > 150, (float)sin(a * 0.5), (float)(sin(a * 0.3) * 0.2), (float)cos(a * 0.5));
    sim_input2(t % 400 == 10, t % 500 == 20, 0, t % 900 == 5, t % 333 == 0);
    if (t % 250 == 3) sim_throw();
    sim_tick(); t++;
    if (t % 60 == 0) printf("%u\n", sim_checksum());
  }
}
