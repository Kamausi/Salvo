// Read the original map definitions directly from v52's freestanding C++.
// A fresh process per fixture isolates the simulation's static state.
#include <cstdio>
#include <cstdlib>
#include "../versions/salvo-v52/sim.cpp"

int main(int argc, char **argv) {
    if (argc != 4) return 2;
    const int map = std::atoi(argv[1]), mode = std::atoi(argv[2]), team = std::atoi(argv[3]);
    sim_set_loadout(0);
    sim_set_class(0, 4, 0, 0, 0, 1, 0);
    sim_set_gear(0, 0, -1);
    sim_set_map(map);
    sim_set_mode(mode);
    sim_spectate(0);
    sim_set_rules(0);
    sim_init(12345, team - 1, team, 1, 30);
    sim_set_view(0);
    sim_set_time_limit(600);
    if (sim_map_id() != map || sim_mode_id() != mode) return 3;

    const int counts[] = {sim_ent_count(), sim_box_count(), sim_flag_count()};
    static_assert(sizeof(int) == 4 && sizeof(float) == 4);
    std::fwrite(counts, sizeof(int), 3, stdout);
    std::fwrite(sim_boxes(), 7 * sizeof(float), counts[1], stdout);
    std::fwrite(sim_flags(), 4 * sizeof(float), counts[2], stdout);
    return std::ferror(stdout) || std::fflush(stdout);
}
